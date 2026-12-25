import { PARTY } from '@/party.config'
export const MANUAL: { icon: string; title: string; steps: string[] }[] = [
  {
    icon: '✨',
    title: 'Entrar por primera vez',
    steps: [
      'Abre el enlace que comparte quien organiza y pulsa «Apuntarme».',
      'Escribe tu nombre o apodo, elige una contraseña y, si quieres, tu personaje o foto. No hace falta correo.',
      `Hay ${PARTY.maxGuests} plazas: cuando se llenan, no entra nadie más.`,
      'El móvil se queda identificado: puedes cerrar la app, recargar o instalarla y seguirás dentro.',
      'Si instalas la app en iPhone después de apuntarte, entra en ella con tu usuario y contraseña.',
    ],
  },
  {
    icon: '🪪',
    title: 'Usuario y apodo',
    steps: [
      'Tu usuario sale de tu apodo (por ejemplo, @mazapan) y es fijo: solo lo puede cambiar quien organiza.',
      'Tu apodo es como te ve el grupo. Cámbialo cuando quieras en Ajustes → Mi cuenta.',
      'Aunque cambies de apodo, tus productos, respuestas y compras siguen siendo tuyos.',
    ],
  },
  {
    icon: '🔐',
    title: 'Volver a entrar',
    steps: [
      'En otro móvil, o si cierras sesión: «Ya me apunté: entrar», con tu usuario y tu contraseña.',
      'Cambia la contraseña en Ajustes → Seguridad. Nadie puede verla, tampoco quien organiza.',
      'Si la olvidas, pide ayuda a quien organiza: te manda una invitación y pones otra.',
      'Desde Seguridad puedes cerrar la sesión en otros dispositivos. En una ventana privada del navegador la sesión se pierde al cerrarla.',
    ],
  },
  {
    icon: '➕',
    title: 'Añadir productos',
    steps: [
      'Pulsa el botón + y elige: «Quiero / necesito», «Yo lo llevo», «Compra en común» o «Añadir una tarea».',
      'El icono y la categoría se ponen solos. Puedes cambiarlos en «Más detalles».',
      'Si el producto ya está en el catálogo no se duplica: se apunta que tú también lo quieres.',
    ],
  },
  {
    icon: '🛍️',
    title: 'Catálogo: Lo quiero o Paso',
    steps: [
      'En Mis listas → Catálogo están todos los productos que ha propuesto el grupo.',
      'Responde en cada uno: «Lo quiero» o «Paso». Cada persona solo responde por sí misma.',
      'Toca el producto para poner tu cantidad, unidad, marca preferida, marcas que te valen y notas.',
      'Las cantidades se suman y siempre se ve el desglose por persona.',
    ],
  },
  {
    icon: '✏️',
    title: 'Editar lo tuyo',
    steps: [
      'Cada apunte lleva el nombre de quien lo puso: solo esa persona (y quien organiza) puede editarlo o borrarlo.',
      'Si retiras un producto en el que ya se ha apuntado alguien, no desaparece sin más: lo verán en «Mi actividad».',
      'Lo que borres se puede recuperar durante 30 días en «Mi actividad».',
    ],
  },
  {
    icon: '🎒',
    title: 'Lo que llevas',
    steps: [
      'Elige «Yo lo llevo» y di si lo pueden usar otras personas. Por defecto es personal.',
      'Marca cómo va: lo llevaré, confirmado, preparado, ya lo he llevado o disponible en el alojamiento.',
      'Si es compartible y alguien pide lo mismo, la app propone usarlo y tú confirmas.',
    ],
  },
  {
    icon: '🤝',
    title: 'Compra en común',
    steps: [
      'Se crea desde el botón + → «Compra en común» y solo aparece allí lo creado así.',
      'Elige quién participa. Quien la crea viene ya marcado y puedes cambiarlo.',
      'Cada persona pulsa «Participo» o «No participo». Nadie puede contestar por otra.',
      '«Ver todos» muestra quién está, su estado y cuánto le toca.',
    ],
  },
  {
    icon: '🛒',
    title: 'Comprar y consultar compras',
    steps: [
      'Pulsa «Me encargo de comprarlo»: así no lo compra nadie más. Puedes soltarlo o pasárselo a otra persona.',
      'Al comprar, pulsa «He comprado» y apunta cuánto, la marca y el precio. Lo que falte sigue pendiente.',
      'Si compras de más, se apunta expresamente como excedente.',
      'En Compra común → Comprado está el historial: quién compró qué, lo pendiente y quién se encarga.',
      'En Mi actividad → Mis compras está lo tuyo.',
      'La lista de «Por comprar» se puede sacar en PDF, texto o WhatsApp.',
    ],
  },
  {
    icon: '🔔',
    title: 'Avisos y notificaciones',
    steps: [
      'La campana de Inicio (o Ajustes → Avisos del grupo) guarda lo que pasa: quién se une, productos, listas, compras y lo que te encargan.',
      'Para que te suene con la app cerrada: Ajustes → Notificaciones → «Activar notificaciones», en cada móvil, y prueba con «Enviar notificación de prueba».',
      'En iPhone o iPad hay que añadir antes la app a la pantalla de inicio desde Safari.',
      'Allí eliges de qué quieres enterarte, cada cuánto se agrupa lo repetitivo y puedes silenciar un rato.',
    ],
  },
  {
    icon: '🗝️',
    title: 'Organizar (quien crea el plan)',
    steps: [
      `Ajustes → Organizar e invitar → «Compartir el enlace para apuntarse». Caben ${PARTY.maxGuests}, contándote.`,
      'Cuando estéis todos, o si se cuela alguien, apaga «Admitir nuevas inscripciones».',
      'Para quitar a alguien, toca el lápiz junto a su nombre → «Quitar del plan»: su plaza queda libre.',
      'Si alguien olvida la contraseña: lápiz → «Revocar acceso», y después el QR para mandarle una invitación.',
      'Lo que cambies de otras personas queda registrado en Actividad, donde puedes anotar el motivo.',
      'Pon tu propia contraseña en Ajustes → Seguridad.',
    ],
  },
  {
    icon: '🧑‍🤝‍🧑',
    title: 'Participantes y votaciones',
    steps: [
      'Mis listas → Participantes muestra lo que quiere, lleva, aporta y tiene pendiente cada persona, con filtros.',
      'En Inicio → Votaciones se pregunta al grupo: una respuesta por persona, y se puede cambiar mientras esté abierta.',
    ],
  },
  {
    icon: '📝',
    title: 'Listas',
    steps: [
      'En «Mis listas» puedes crear listas y añadir productos. Cada producto sigue siendo de quien lo puso.',
      'Solo quien creó una lista (o quien organiza) puede editarla o archivarla. Una lista con cosas de otras personas no se puede eliminar.',
      'Al duplicar una lista se copia lo del grupo y lo tuyo, con todo pendiente.',
    ],
  },
  {
    icon: '🧾',
    title: 'Escanear tickets',
    steps: [
      'Mis listas → Escanear ticket. Haz la foto con buena luz, el ticket estirado y ocupando toda la pantalla.',
      'La lectura se hace dentro de tu móvil. La primera vez descarga el lector (unos 5 MB).',
      'Revisa siempre el resultado: corrige nombres o precios y quita lo que no sea un producto.',
      'Antes de guardar ves qué pendientes se van a marcar y puedes desmarcar cualquiera. Lo que no sale en el ticket no se toca; lo que no estaba apuntado se añade.',
    ],
  },
  {
    icon: '🍽️',
    title: 'Menú omnívoro o vegetariano',
    steps: [
      'Ideas → Menú con lo comprado. Elige omnívoro o vegetariano.',
      'La app propone entrante, principal y postre según lo que ya tenéis y te dice qué falta.',
      '«Otra opción» cambia el plato. «Añadir lo que falta» lo manda a la compra.',
      'Los alérgenos son orientativos: comprueba siempre las etiquetas si alguien tiene alergia.',
    ],
  },
  {
    icon: '🎲',
    title: 'Juegos y retos',
    steps: [
      'Inicio → Juegos. Escribe el nombre de cada persona: cada una recibe un número.',
      'Lanza los dados: el rojo decide el tipo de prueba y el dorado a quién le toca.',
      'Hay tres mazos: despedir el año, empezarlo y atrevidos. Siempre se puede pulsar «Paso».',
      'Activa «Sin alcohol» para cambiar los sorbos por gestos. Si bebes, no conduzcas.',
    ],
  },
  {
    icon: '📸',
    title: 'Fotos navideñas',
    steps: [
      'Fotos → Hacer foto. Elige marco y añade gorros, astas o gafas: arrástralos con el dedo.',
      'Usa el temporizador para que salgáis todos.',
      '«Compartir» abre el menú de tu móvil: elige Instagram y después historia o publicación. Si tu navegador no lo permite, la foto se descarga y la subes tú.',
      'Las fotos que guardes solo las ve la gente de vuestro plan.',
    ],
  },
  {
    icon: '⏰',
    title: 'Aviso de las 23:50',
    steps: [
      'Ajustes → Aviso de medianoche → Activar.',
      'Con la app abierta sonará una campana a las 23:50 y verás los diez últimos minutos en grande.',
      'Con la app cerrada, un móvil no deja que una web haga sonar una alarma. Recibirás una notificación si la permites, y puedes añadir la alarma al calendario como refuerzo.',
      'En iPhone, las notificaciones solo funcionan si instalas la app en la pantalla de inicio.',
      'Sube el volumen y quita el modo silencio. Usa «Probar sonido» antes de la cena.',
    ],
  },
  {
    icon: '📱',
    title: 'Instalar la app',
    steps: [
      'Android y ordenador: Ajustes → Instalar aplicación, o el menú del navegador → «Instalar aplicación».',
      'iPhone: abre la web en Safari, pulsa Compartir y elige «Añadir a pantalla de inicio».',
    ],
  },
  {
    icon: '📡',
    title: 'Sin conexión',
    steps: [
      'Todo se guarda primero en tu móvil, así que puedes seguir usando la app sin internet.',
      'Los cambios se marcan como «Pendiente de sincronizar» y se envían solos al volver la conexión. Si el servidor rechaza uno, la app te avisa.',
      'Si dos personas cambian el mismo dato a la vez, se queda el último cambio; si cambian datos distintos, se conservan ambos.',
      'No borres los datos del navegador mientras veas cambios pendientes.',
    ],
  },
  {
    icon: '🚑',
    title: 'Emergencias',
    steps: [
      'Mapa → el botón rojo llama al 112. Úsalo siempre ante una emergencia vital.',
      'Debajo tienes centros de salud y hospitales, con su teléfono y cómo llegar.',
      'Comprueba los horarios de tiendas y farmacias: el 31 de diciembre y el 1 de enero suelen ser distintos.',
    ],
  },
]
