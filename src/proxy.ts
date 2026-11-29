export { auth as proxy } from '@/auth'

export const config = {
    matcher: ['/((?!api/auth|_next/static|_next/image|favicon.ico|manifest.json|.*\\.(?:png|svg|jpg|jpeg|gif|webp|ico)$).*)'],
}
