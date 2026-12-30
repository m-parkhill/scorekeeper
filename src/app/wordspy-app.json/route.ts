import { wordspyApp } from '../../wordspy-app'

// Built once at build time: the manifest only changes with a deploy.
export const dynamic = 'force-static'

export function GET() {
  return Response.json(wordspyApp, { headers: { 'Cache-Control': 'public, max-age=300' } })
}
