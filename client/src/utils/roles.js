// Roles come from the server (/api/auth/me). The server checks them again on every request.
export const isStaff = (user) => user?.role === 'staff' || user?.role === 'admin'
export const isAdmin = (user) => user?.role === 'admin'
