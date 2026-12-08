import path from 'node:path'

// Ports and a database of their own, so the tests never touch a running app or its data.
export const API_PORT = '8100'
export const WEB_PORT = '5273'
export const ROOT = path.join(__dirname, '..')
export const TEST_DB = path.join(__dirname, 'tmp', 'accountable.db')
