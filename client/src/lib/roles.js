/**
 * Cómo se nombra cada rol en el panel. Los permisos viven en RoleRoute y en el
 * servidor; esto es sólo presentación.
 */
export const ROLES = {
  ADMIN: { label: 'Administrador', scope: 'Todo el contenido del sitio' },
  EDITOR: { label: 'Editor', scope: 'Todo el contenido del sitio' },
  COORDINATOR: { label: 'Coordinador', scope: 'Contenido de una sola etapa' },
};

export function roleInfo(role) {
  return ROLES[role] ?? { label: 'Sin rol', scope: 'Sin permisos asignados' };
}
