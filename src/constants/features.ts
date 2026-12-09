/**
 * Pagos y planes ocultos hasta que exista el sistema de pago (ClickUp 1k5m23nepmz). En false se
 * ocultan los accesos de UI a /perfil/pagos y /empresa/plan (tab "Pago" del perfil, "Ver pagos",
 * "Pagar plan", "Cambiar plan", "Mejorar/Subir de plan", acción de notificaciones de pago) y la
 * comparativa de planes del paso 4 del registro. Las pantallas siguen existiendo: volver a true
 * las reactiva sin más cambios.
 */
export const PAGOS_HABILITADOS = false;
