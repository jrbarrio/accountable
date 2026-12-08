import { Link } from 'react-router'

export function NotFound({ what = 'page' }: { what?: string }) {
  return (
    <section className="panel">
      <h1>This {what} doesn't exist</h1>
      <p>
        It may have been deleted. <Link to="/">Go to the dashboard</Link>
      </p>
    </section>
  )
}
