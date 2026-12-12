/** Plantilla de fondo por defecto para los certificados. */
export const DEFAULT_CERTIFICATE_TEMPLATE =
  'https://res.cloudinary.com/dopkch3x9/image/upload/v1782673061/Certificado_de_Participacion_1_rzodb0.png';

/**
 * Plantillas específicas por evento. Se elige la primera cuyo `match` coincida
 * (sin distinguir mayúsculas) con el slug del evento.
 */
const EVENT_CERTIFICATE_TEMPLATES: readonly { match: string; src: string }[] = [
  {
    match: 'devfest',
    src: 'https://res.cloudinary.com/dkoqe8las/image/upload/v1797064797/devfest_adtnfg.png',
  },
];

export function getCertificateTemplate(eventSlug: string | null | undefined): string {
  const slug = (eventSlug ?? '').toLowerCase();
  return (
    EVENT_CERTIFICATE_TEMPLATES.find((t) => slug.includes(t.match))?.src ??
    DEFAULT_CERTIFICATE_TEMPLATE
  );
}
