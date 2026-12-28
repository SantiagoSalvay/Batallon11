/**
 * Cómo se nombra cada rol en el panel: sólo presentación. Los permisos de cada
 * pantalla viven en RoleRoute y en el servidor.
 */
export const ROLES = {
  ADMIN: { label: 'Administrador', scope: 'Todo el contenido del sitio' },
  EDITOR: { label: 'Editor', scope: 'Todo el contenido del sitio' },
  COORDINATOR: { label: 'Coordinador', scope: 'Contenido de una sola etapa' },
  UNIFORMS: { label: 'Encargado de uniformes', scope: 'Solo la sección Uniformes' },
};

// Lista explícita: sumar una etiqueta a ROLES no tiene que abrir el panel.
const STAFF_ROLES = ['ADMIN', 'EDITOR', 'COORDINATOR', 'UNIFORMS'];

/** Si la cuenta puede entrar al panel. */
export function isStaff(user) {
  return STAFF_ROLES.includes(user?.role);
}

/** La primera pantalla de cada rol. El encargado de uniformes no tiene Inicio. */
export const panelHome = (user) => (user?.role === 'UNIFORMS' ? '/admin/uniformes' : '/admin');

export function roleInfo(role) {
  return ROLES[role] ?? { label: 'Sin rol', scope: 'Sin permisos asignados' };
}
