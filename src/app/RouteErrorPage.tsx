import { isRouteErrorResponse, Link, useRouteError } from 'react-router'

/** Shown when a route throws while rendering. */
export function RouteErrorPage() {
  const error = useRouteError()
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : 'An unexpected error occurred.'

  return (
    <div role="alert" className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="text-muted">{message}</p>
      <Link to="/" className="mt-2 font-medium text-primary hover:underline">
        Back to dashboard
      </Link>
    </div>
  )
}
