"""Who is asking: the Supabase access token that every API request carries."""

import json
import logging
from http.client import HTTPException as BadResponse
from typing import Annotated
from urllib.request import Request as HttpRequest
from urllib.request import urlopen

import jwt
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

logger = logging.getLogger("uvicorn.error")

# The kinds of signature Supabase's asymmetric signing keys make
ALGORITHMS = ["ES256", "RS256"]
# Supabase asks that its signing keys aren't kept for longer
KEYS_KEPT_SECONDS = 600
# Allows for a clock that runs a little behind Supabase's
CLOCK_LEEWAY_SECONDS = 30
SUPABASE_TIMEOUT_SECONDS = 10


def _refused() -> HTTPException:
    return HTTPException(401, "Your sign-in has ended. Sign in again.", headers={"WWW-Authenticate": "Bearer"})


class Supabase:
    """The project that the people signing in belong to."""

    def __init__(self, url: str, publishable_key: str):
        self.url = f"{url.rstrip('/')}/auth/v1"
        self._headers = {"apikey": publishable_key}
        self._keys = jwt.PyJWKClient(
            f"{self.url}/.well-known/jwks.json",
            lifespan=KEYS_KEPT_SECONDS,
            headers=self._headers,
            timeout=SUPABASE_TIMEOUT_SECONDS,
        )

    def check_sign_ups_are_off(self) -> None:
        """Stops the app if anyone can make themselves an account, and so read the data."""
        request = HttpRequest(f"{self.url}/settings", headers=self._headers)
        try:
            with urlopen(request, timeout=SUPABASE_TIMEOUT_SECONDS) as response:
                off = json.load(response).get("disable_signup")
        except (OSError, BadResponse, ValueError, AttributeError) as error:  # no answer, or one that makes no sense
            logger.warning("Couldn't ask Supabase whether sign-ups are off: %s", error)
            return
        if off is False:
            raise RuntimeError(
                "Anyone can sign up in your Supabase project. "
                "Turn off 'Allow new users to sign up' in Authentication, then start again."
            )

    def email_in(self, token: str) -> str:
        """The email address of the signed-in person the token belongs to. Refuses any other token."""
        try:
            key = self._keys.get_signing_key_from_jwt(token)
            claims = jwt.decode(
                token,
                key,
                algorithms=ALGORITHMS,
                audience="authenticated",
                issuer=self.url,
                leeway=CLOCK_LEEWAY_SECONDS,
                options={"require": ["exp", "iss", "aud", "sub"]},
            )
        # The keys couldn't be fetched, or what came back wasn't a set of keys
        except (jwt.PyJWKClientConnectionError, jwt.PyJWKSetError, ValueError) as error:
            logger.warning("Couldn't fetch Supabase's signing keys: %s", error)
            raise HTTPException(503, "Couldn't check your sign-in. Try again shortly.") from None
        except jwt.PyJWTError:
            raise _refused() from None
        email = claims.get("email")
        if claims.get("role") != "authenticated" or claims.get("is_anonymous") or not email:
            raise _refused()
        return email


_bearer = HTTPBearer(auto_error=False)


def signed_in(request: Request, credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)]) -> str:
    """The email address of the person asking."""
    if credentials is None:
        raise _refused()
    return request.app.state.supabase.email_in(credentials.credentials)


# A route takes `person: PersonDep` to learn who is asking.
PersonDep = Annotated[str, Depends(signed_in)]
