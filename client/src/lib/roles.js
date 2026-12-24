/**
 * Cómo se nombra cada rol en el panel: sólo presentación. Los permisos de cada
 * pantalla viven en RoleRoute y en el servidor.
 */
export const ROLES = {
  ADMIN: { label: 'Administrador', scope: 'Todo el contenido del sitio' },
  EDITOR: { label: 'Editor', scope: 'Todo el contenido del sitio' },
  COORDINATOR: { label: 'Coordinador', scope: 'Contenido de una sola etapa' },
};

// Lista explícita: sumar una etiqueta a ROLES no tiene que abrir el panel.
const STAFF_ROLES = ['ADMIN', 'EDITOR', 'COORDINATOR'];

/** Si la cuenta puede entrar al panel. */
export function isStaff(user) {
  return STAFF_ROLES.includes(user?.role);
}

export function roleInfo(role) {
  return ROLES[role] ?? { label: 'Sin rol', scope: 'Sin permisos asignados' };
}
