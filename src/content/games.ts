import { NEW_YEAR, OLD_YEAR } from '@/party.config'
export type Pack = 'despedir' | 'empezar' | 'atrevidos'
export const PACKS: { key: Pack; title: string; icon: string; text: string }[] = [
  {
    key: 'despedir',
    title: `Despedir ${OLD_YEAR}`,
    icon: '👋',
    text: 'Para antes de las uvas: recuerdos, risas y cuentas pendientes.',
  },
  {
    key: 'empezar',
    title: `Empezar ${NEW_YEAR}`,
    icon: '🌟',
    text: 'Para después de las uvas: promesas, energía y primeras veces.',
  },
  {
    key: 'atrevidos',
    title: 'Atrevidos',
    icon: '🔥',
    text: 'Un punto más picante. Solo entre adultos y siempre se puede pasar.',
  },
]
/** Qué significa cada cara del dado rojo. */
export const FACES = [
  { icon: '🥂', title: 'Brindis', text: 'Toca beber… lo que tú quieras' },
  { icon: '🎭', title: 'Reto', text: 'Hazlo delante de todos' },
  { icon: '💬', title: 'Confesión', text: 'La verdad y nada más' },
  { icon: '📸', title: 'Foto', text: 'Prepara la cámara' },
  { icon: '💌', title: 'Algo bonito', text: 'Di algo bonito de alguien' },
  { icon: '👯', title: 'Todos', text: 'Aquí juega el grupo entero' },
] as const

/** {p} = quien juega · {o} = otra persona al azar */
export const CHALLENGES: Record<Pack, string[][]> = {
  despedir: [
    [
      `{p} brinda por lo mejor que le ha pasado en ${OLD_YEAR} y todos dan un sorbo.`,
      'Bebe un sorbo quien haya llorado de risa este año. {p} cuenta cuándo.',
      '{p} elige una palabra prohibida hasta las doce. Quien la diga, sorbo.',
      '{p} y {o} brindan entrelazando los brazos.',
      `Sorbo para quien haya abandonado el gimnasio en ${OLD_YEAR}. {p} pone la penitencia.`,
      '{p} propone un brindis en verso. Si no rima, repite.',
    ],
    [
      `{p} resume su ${OLD_YEAR} en diez segundos solo con mímica.`,
      '{p} imita a {o} hasta que alguien lo adivine.',
      '{p} da las noticias del año del grupo como si fuera el telediario.',
      '{p} canta un villancico con la voz de un personaje famoso.',
      '{p} vende un polvorón como si fuera un artículo de lujo.',
      '{p} desfila por el salón presentando su look de esta noche.',
    ],
    [
      `{p}: ¿qué propósito de ${OLD_YEAR} no llegó ni a febrero?`,
      '{p}: ¿cuál ha sido tu mayor metedura de pata del año?',
      '{p}: ¿qué has aprendido este año que no sabías?',
      '{p}: enseña la última foto de tu galería que puedas enseñar.',
      `{p}: ¿qué compra de ${OLD_YEAR} fue un error absoluto?`,
      '{p}: ¿a quién deberías haber llamado más este año?',
    ],
    [
      'Foto de {p} y {o} recreando la portada de un disco de los 80.',
      'Foto de grupo: todos con la cara que se os quedó con la peor noticia del año.',
      '{p} hace un selfi con todos los zapatos de la fiesta.',
      'Foto «familia muy seria»: {p} coloca a cada uno. Prohibido reír.',
      'Foto de {p} abrazando su comida favorita de la cena.',
      'Recread un belén viviente. {p} reparte los papeles.',
    ],
    [
      '{p} le dice a {o} qué ha admirado de su año.',
      '{p} da las gracias a {o} por algo que quizá ni recuerde.',
      '{p} cuenta su recuerdo favorito con {o}.',
      '{p} describe a {o} con tres palabras bonitas.',
      '{p} dice una cosa que {o} hace mejor que nadie.',
      `{p} le dedica a {o} el premio que se merece por ${OLD_YEAR}.`,
    ],
    [
      'Todos a la vez: señalad a quien ha tenido el año más loco. Quien gane, reparte tres sorbos.',
      `Ronda rápida: cada uno dice la canción de su ${OLD_YEAR}. Empieza {p}.`,
      'Abrazo grupal de diez segundos. {p} cuenta en voz alta.',
      'Todos en silencio treinta segundos. Quien se ría primero, reto de {p}.',
      `Cada uno escribe algo que quiere dejar en ${OLD_YEAR} en un papel. {p} los rompe todos.`,
      'Conga por todo el apartamento. {p} va en cabeza.',
    ],
  ],
  empezar: [
    [
      `{p} hace el primer brindis de ${NEW_YEAR}.`,
      'Sorbo quien ya haya incumplido un propósito. {p} vigila.',
      '{p} brinda con {o} por un plan que harán juntos este año.',
      'Quien tenga el móvil en la mano, sorbo. {p} da la señal.',
      `{p} inventa el brindis oficial del grupo para ${NEW_YEAR}. Se repite toda la noche.`,
      'Sorbo quien lleve algo rojo. {p} comprueba solo lo que esté a la vista.',
    ],
    [
      '{p} enseña un paso de baile y todos lo copian.',
      '{p} graba el primer mensaje de audio del año, cantado, para un familiar.',
      '{p} habla como si estuviera en 2050 durante una ronda.',
      '{p} da un discurso presidencial de veinte segundos.',
      '{p} hace el primer karaoke del año: estribillo a elección de {o}.',
      '{p} dirige una clase de estiramientos de un minuto para los supervivientes.',
    ],
    [
      `{p}: ¿qué te da miedo y vas a hacer igualmente en ${NEW_YEAR}?`,
      '{p}: un viaje, una comida y una persona para este año.',
      '{p}: ¿qué hábito vas a dejar de verdad?',
      `{p}: si ${NEW_YEAR} fuera una película, ¿cómo se titularía la tuya?`,
      '{p}: ¿qué te gustaría estar celebrando dentro de un año?',
      '{p}: ¿qué consejo te darías a ti mismo hace un año?',
    ],
    [
      'Primera foto de grupo del año: todos saltando a la cuenta de {p}.',
      '{p} y {o} posan como dos estatuas de sal.',
      'Foto en la que nadie mire a cámara. {p} dirige.',
      'Foto formando el número 27 con vuestros cuerpos. {p} manda.',
      'Foto de {p} con el mejor cotillón que encuentre.',
      'Selfi de {p} con la persona más despierta y la más dormida.',
    ],
    [
      `{p} le desea a {o} algo muy concreto para ${NEW_YEAR}.`,
      '{p} promete invitar a {o} a algo antes de marzo. Hay testigos.',
      '{p} dice qué superpoder tiene {o}.',
      '{p} explica por qué {o} haría buen equipo con cualquiera.',
      '{p} le escribe a {o} un mensaje bonito para leer mañana.',
      '{p} dice algo bonito de la persona de su izquierda.',
    ],
    [
      'Cada uno dice un propósito en una palabra. {p} los memoriza y los repite.',
      'Apuesta de grupo: ¿quién será el primero en dormirse? Votad ya.',
      'Todos bailan la misma canción con los ojos cerrados. La elige {p}.',
      'Decidid juntos un plan para antes del verano. {p} lo apunta.',
      'Teléfono estropeado con un propósito absurdo que inventa {p}.',
      'Todos beben un vaso de agua. Orden de {p}. Mañana lo agradeceréis.',
    ],
  ],
  atrevidos: [
    [
      'Sorbo quien haya escrito a un ex este año. {p} mira fijamente.',
      '{p} reparte tres sorbos entre quienes mejor besen, según su criterio.',
      '{p} y {o} se miran a los ojos quince segundos. Quien aparte la vista, sorbo.',
      'Sorbo quien haya tenido un amor platónico en el trabajo o en clase. {p} empieza.',
      'Sorbo quien haya hecho match con alguien de esta provincia. {p} pregunta.',
      '{p} dice «dos verdades y una mentira» picantes. Quien falle, sorbo.',
    ],
    [
      '{p} baila de forma seductora con una silla durante quince segundos.',
      '{p} lee en voz alta los ingredientes de algo de la cocina con voz sensual.',
      '{p} hace una declaración de amor apasionada a una botella de agua.',
      '{p} le tira la mejor frase de ligar que conozca a la lámpara. {o} puntúa.',
      '{p} deja que {o} le elija la foto de perfil durante una hora.',
      '{p} intercambia una prenda de abrigo o un accesorio con {o} hasta la próxima ronda.',
    ],
    [
      '{p}: ¿cuál ha sido tu peor cita?',
      '{p}: ¿qué te parece irresistible de alguien aunque no lo digas nunca?',
      '{p}: ¿cuál es el mensaje más vergonzoso que has enviado a quien no era?',
      '{p}: ¿dónde fue tu beso más raro?',
      '{p}: ¿qué canción pondrías para seducir a alguien?',
      '{p}: ¿a qué famoso dirías que sí sin preguntar nada?',
    ],
    [
      '{p} y {o} recrean el cartel de una película romántica.',
      '{p} posa como en un anuncio de colonia. Con viento, por favor.',
      'Foto bajo el muérdago: {p} elige beso en la mejilla o choque de puños, si la otra persona quiere.',
      '{p} posa como si le acabaran de pillar in fraganti.',
      'Foto de {p} con su mejor mirada intensa y un langostino.',
      'Sesión de grupo «alfombra roja». {p} hace de paparazzi.',
    ],
    [
      '{p} dice qué rasgo de {o} enamora a cualquiera.',
      '{p} le dedica a {o} un piropo elegante, sin una sola grosería.',
      '{p} confiesa la primera impresión que tuvo de {o} y cómo ha cambiado.',
      '{p} escribe el perfil de citas perfecto de {o} y lo lee en alto.',
      '{p} dice la prenda que mejor le sienta a {o}.',
      '{p} da un masaje de manos de treinta segundos a {o}, si le apetece.',
    ],
    [
      'Votación: ¿quién liga más sin darse cuenta? {p} cuenta los votos.',
      'Yo nunca, ronda rápida: tres frases de {p}.',
      'Quien quiera enseña sus calcetines rojos. {p} elige ganador.',
      'Todos dicen a la vez su «sí, quiero» más dramático. {p} elige el mejor.',
      'Baile lento de treinta segundos con quien tengas enfrente, si ambos queréis.',
      'Cada uno cuenta su «tierra, trágame» amoroso en una frase. Empieza {p}.',
    ],
  ],
}
export const PARTY_GAMES = [
  {
    key: 'yo-nunca',
    icon: '🙈',
    title: 'Yo nunca',
    rules: [
      'Alguien lee la frase en voz alta.',
      'Quien SÍ lo haya hecho, da un sorbo.',
      'Quien quiera puede contar la historia. Nadie está obligado.',
    ],
    prompts: [
      'Yo nunca he fingido que me gustaba un regalo.',
      'Yo nunca me he comido las uvas antes de tiempo.',
      'Yo nunca he vuelto a regalar un regalo.',
      'Yo nunca me he quedado dormido en una fiesta.',
      'Yo nunca he mandado «feliz año» a la persona equivocada.',
      'Yo nunca he cotilleado el perfil de un ex en Navidad.',
      'Yo nunca me he atragantado con las campanadas.',
      'Yo nunca he dicho «llego en cinco minutos» desde la ducha.',
      'Yo nunca he culpado a otro de acabarse el turrón.',
      'Yo nunca me he apuntado al gimnasio en enero y he ido dos veces.',
      'Yo nunca he llevado ropa interior roja en Nochevieja.',
      'Yo nunca he llorado con un anuncio de Navidad.',
      'Yo nunca he buscado mi propio nombre en internet.',
      'Yo nunca he fingido una llamada para irme de un sitio.',
      'Yo nunca he besado a alguien a medianoche.',
      'Yo nunca he perdido el móvil llevándolo en la mano.',
    ],
  },
  {
    key: 'mas-probable',
    icon: '🎯',
    title: '¿Quién es más probable que…?',
    rules: [
      'Se lee la pregunta y, a la de tres, todos señalan a alguien.',
      'Cada persona da tantos sorbos como dedos la señalen (máximo tres).',
      'En caso de empate, reparten.',
    ],
    prompts: [
      '…acabe el año con un tatuaje nuevo?',
      '…se quede dormido en el sofá antes de las dos?',
      '…se case por sorpresa?',
      '…pierda las llaves esta noche?',
      '…haga llorar a todos con un brindis?',
      '…se haga famoso por accidente?',
      '…escriba a su ex a las tres de la mañana?',
      '…termine cocinando a las cinco?',
      `…se mude de país en ${NEW_YEAR}?`,
      '…conteste a este mensaje dentro de una semana?',
      '…gane un concurso de baile?',
      '…adopte un animal este año?',
      '…se ría en el peor momento?',
      '…llegue tarde a su propia boda?',
    ],
  },
  {
    key: 'medusa',
    icon: '👀',
    title: 'Medusa',
    rules: [
      'Todos miran al suelo en círculo.',
      'A la de tres, levantad la vista y mirad a alguien.',
      'Si dos personas se miran, gritan «¡Medusa!» y dan un sorbo.',
    ],
    prompts: [],
  },
  {
    key: 'tres-seis-nueve',
    icon: '🧠',
    title: 'Tres, seis, nueve',
    rules: [
      'Contad en círculo desde el 1, un número por persona.',
      'Si el número contiene un 3, un 6 o un 9, se da una palmada en lugar de decirlo.',
      'Quien falle, sorbo y se empieza de nuevo. Récord a batir: 27.',
    ],
    prompts: [],
  },
  {
    key: 'villancico',
    icon: '🎙️',
    title: 'Bingo de villancicos',
    rules: [
      'Sonará un villancico: cada uno elige una palabra antes de empezar (burrito, campana, río…).',
      'Cada vez que suene tu palabra, repartes un sorbo.',
      'Si no suena ninguna vez, te lo tomas tú.',
    ],
    prompts: [],
  },
  {
    key: 'casa-de-hielo',
    icon: '🧊',
    title: 'La carrera del hielo',
    rules: [
      'Dos equipos, un cubito cada uno.',
      'Hay que derretirlo solo con las manos, pasándolo cada diez segundos.',
      'El equipo que pierda prepara la siguiente ronda de bebidas para todos.',
    ],
    prompts: [],
  },
] as const
export const PHOTO_CHALLENGES = [
  {
    icon: '🎅',
    title: 'Santa Claus en apuros',
    text: 'Alguien intenta entrar por un sitio imposible. Los demás tiran de los pies.',
  },
  { icon: '🦌', title: 'El trineo humano', text: 'Una fila de renos y alguien al mando. Con cara de velocidad.' },
  { icon: '🍇', title: 'Boca llena', text: 'Todos con las doce uvas a la vez… en la mano, haciendo el gesto.' },
  {
    icon: '👑',
    title: 'Reyes Magos de rebajas',
    text: 'Tres personas, tres coronas improvisadas y regalos de cocina.',
  },
  {
    icon: '🎬',
    title: 'Cartel de película',
    text: 'Elegid género y poned cara de cartel. El título va en el pie de foto.',
  },
  { icon: '🗿', title: 'Foto de familia de 1890', text: 'Todos serios, rectos y sin pestañear.' },
  { icon: '🔄', title: 'Cambio de look', text: 'Cada uno lleva un accesorio de otra persona.' },
  { icon: '⭐', title: 'El árbol viviente', text: 'Formad un árbol con brazos, luces y una estrella arriba.' },
  {
    icon: '😂',
    title: 'La risa contagiosa',
    text: 'Uno se ríe, los demás intentan no hacerlo. Dispara en el momento justo.',
  },
  { icon: '🕛', title: 'Un minuto después', text: `La primera foto de ${NEW_YEAR}, sin repetir y sin filtros.` },
  { icon: '🤳', title: 'Ascensor lleno', text: 'Todos en el espacio más pequeño que encontréis.' },
  { icon: '🥂', title: 'El brindis perfecto', text: 'Todas las copas en el centro, vistas desde arriba.' },
]
export const COMPLIMENT_IDEAS = [
  'Gracias por estar siempre que hace falta, incluso cuando no se pide.',
  'Contigo cualquier plan tonto acaba siendo un recuerdo.',
  'Tienes el don de hacer que la gente se sienta en casa.',
  'Me encanta cómo te ríes: hace que todos nos riamos.',
  'Este año te has superado y no sé si te lo has dicho.',
  'Eres de las personas con las que quiero empezar todos los años.',
  'Admiro la calma con la que resuelves lo difícil.',
  'Haces mejores a los que tienes cerca.',
  `Ojalá ${NEW_YEAR} te devuelva todo lo bueno que das.`,
  'Contigo se puede hablar de todo. Eso vale mucho.',
]

/** Número entero uniforme en [0, n) con azar criptográfico. */
export function randomInt(n: number) {
  const max = Math.floor(0x100000000 / n) * n,
    a = new Uint32Array(1)
  do crypto.getRandomValues(a)
  while (a[0] >= max)
  return a[0] % n
}
export function pickChallenge(
  pack: Pack,
  face: number,
  player: string,
  others: string[],
  used: Set<string>,
  soft: boolean,
) {
  const all = CHALLENGES[pack][face - 1]
  const free = all.filter(t => !used.has(t))
  const raw = (free.length ? free : all)[randomInt((free.length ? free : all).length)]
  const other = others.length ? others[randomInt(others.length)] : 'la persona de tu derecha'
  let text = raw.replaceAll('{p}', player).replaceAll('{o}', other)
  if (soft)
    text = text
      .replace(/\bsorbos\b/g, 'puntos')
      .replace(/\bda(n)? un sorbo\b/g, 'pide$1 un deseo')
      .replace(/\bBebe un sorbo\b/g, 'Pide un deseo')
      .replace(/^Sorbo (para )?quien/, 'Palmada $1quien')
      .replace(/\bsorbo\b/g, 'palmada')
  return { raw, text }
}
