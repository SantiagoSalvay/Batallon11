const { listStages, getStageBySlug, stageForAge } = require('../../../shared/stages');
const { today } = require('../age');
const { isoDay, ageFrom, readDni, readHealth } = require('../memberView');

const DAY_MS = 86_400_000;
const CORDOBA_OFFSET_MS = 3 * 3_600_000;
const HEADER_ROW = 1;
const PROTECTION = 'Hoja del sitio: se actualiza sola y lo que cambies acá se pierde.';

const currentYear = () => today().slice(0, 4);

/** Las hojas que siempre tienen que estar, en su orden. */
function baseKeys() {
  return [
    'resumen',
    ...listStages().flatMap(({ slug }) => [
      `${slug}:chicos`,
      `${slug}:inscripciones`,
      `${slug}:asistencia:${currentYear()}`,
    ]),
    'sin-etapa',
  ];
}

/** "Horneros - Chicos". La asistencia de otros años lleva el año en el nombre. */
function sheetTitle(key) {
  if (key === 'resumen') return 'Resumen';
  if (key === 'sin-etapa') return 'Sin etapa';
  const [slug, kind, year] = key.split(':');
  const stage = getStageBySlug(slug).name.split(' ')[0];
  if (kind === 'chicos') return `${stage} - Chicos`;
  if (kind === 'inscripciones') return `${stage} - Inscripciones`;
  return `${stage} - Asistencia${year === currentYear() ? '' : ` ${year}`}`;
}

function tabColor(key) {
  const hex = getStageBySlug(key.split(':')[0])?.color;
  if (!hex) return {};
  const [red, green, blue] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return { tabColorStyle: { rgbColor: { red, green, blue } } };
}

// Las fechas de Sheets son días desde el 30/12/1899.
const serial = (ms) => ms / DAY_MS + 25_569;
const dateSerial = (day) => serial(Date.parse(day));
const cordobaDay = (date) => isoDay(new Date(date.getTime() - CORDOBA_OFFSET_MS));

const FORMATS = {
  text: { type: 'TEXT' },
  int: { type: 'NUMBER', pattern: '0' },
  percent: { type: 'PERCENT', pattern: '0%' },
  date: { type: 'DATE', pattern: 'dd/mm/yyyy' },
  shortDate: { type: 'DATE', pattern: 'dd/mm' },
  dateTime: { type: 'DATE_TIME', pattern: 'dd/mm/yyyy hh:mm' },
};

/** Lo escrito por las familias va siempre como stringValue: Sheets no lo toma como fórmula. */
function cell(value) {
  if (value === null || value === undefined || value === '') return {};
  if (typeof value === 'number') return { userEnteredValue: { numberValue: value } };
  return { userEnteredValue: { stringValue: value } };
}

const byName = (a, b) =>
  a.lastName.localeCompare(b.lastName, 'es') ||
  a.firstName.localeCompare(b.firstName, 'es') ||
  a.id - b.id;

/** Las personas aprobadas, con sus marcas de esos años. Sin dirección ni permisos de más. */
async function loadPeople(db, years) {
  const people = await db.integrante.findMany({
    where: { approvedAt: { not: null } },
    select: {
      id: true,
      titularId: true,
      relationship: true,
      firstName: true,
      lastName: true,
      dniEncrypted: true,
      birthDate: true,
      stageSlug: true,
      emergencyName: true,
      emergencyPhone: true,
      photoConsentAt: true,
      photoConsentRevokedAt: true,
      deactivatedAt: true,
      createdAt: true,
      fichaSalud: { select: { dataEncrypted: true } },
      usuario: {
        select: { datosRegistrado: { select: { firstName: true, lastName: true, phone: true } } },
      },
      asistencias: {
        where: {
          OR: years.map((year) => ({
            date: { gte: new Date(`${year}-01-01`), lte: new Date(`${year}-12-31`) },
          })),
        },
        select: { date: true, present: true, lista: { select: { stageSlug: true } } },
      },
    },
  });
  return people.sort(byName);
}

const RELATIONSHIPS = { MADRE: 'Madre', PADRE: 'Padre', TUTOR: 'Tutor/a', OTRO: 'Otro' };

const adultName = ({ usuario: { datosRegistrado: d } }) => (d ? `${d.lastName}, ${d.firstName}` : '');

/** Avisa que hay algo para leer, nunca qué. Una ficha ilegible también avisa. */
function healthNotice(m) {
  if (!m.fichaSalud) return '';
  const health = readHealth(m);
  const isEmpty =
    health &&
    Object.values(health).every((v) => (typeof v === 'object' ? v?.answer === 'NO' : !v));
  return isEmpty ? '' : 'Ver ficha en el sitio';
}

function photoPermission(m) {
  if (!m.photoConsentAt) return 'No autorizada';
  return m.photoConsentRevokedAt ? 'Retirada' : 'Autorizada';
}

/** Igual que el aviso del panel: Soles no se compara con la edad. */
function otherStage(m) {
  if (m.stageSlug === 'soles') return '';
  const due = stageForAge(ageFrom(m.birthDate));
  return due && due.slug !== m.stageSlug ? due.name : '';
}

const NAME_COLUMNS = [
  { title: 'Apellido', type: 'text', value: (m) => m.lastName },
  { title: 'Nombre', type: 'text', value: (m) => m.firstName },
];
const CHILD_COLUMNS = [
  ...NAME_COLUMNS,
  { title: 'DNI', type: 'text', value: readDni },
  { title: 'Fecha de nacimiento', type: 'date', value: (m) => serial(m.birthDate.getTime()) },
  { title: 'Edad', type: 'int', value: (m) => ageFrom(m.birthDate) },
  { title: 'Adulto responsable', type: 'text', value: adultName },
  {
    title: 'Vínculo',
    type: 'text',
    value: (m) => (m.titularId === null ? RELATIONSHIPS[m.relationship] : 'Es la misma persona'),
  },
  { title: 'Celular', type: 'text', value: (m) => m.usuario.datosRegistrado?.phone },
  { title: 'Contacto de emergencia', type: 'text', value: (m) => m.emergencyName },
  { title: 'Celular de emergencia', type: 'text', value: (m) => m.emergencyPhone },
  { title: 'Salud', type: 'text', value: healthNotice },
];
const ENROLLED_ON = {
  title: 'Fecha de inscripción',
  type: 'date',
  value: (m) => dateSerial(cordobaDay(m.createdAt)),
};
const PHOTO_COLUMN = { title: 'Autorización de fotos', type: 'text', value: photoPermission };
const STAGE_COLUMN = { title: 'Le corresponde otra etapa', type: 'text', value: otherStage };
const ENROLLMENT_COLUMNS = [
  ...NAME_COLUMNS,
  ENROLLED_ON,
  { title: 'Quién lo anotó', type: 'text', value: adultName },
  { title: 'Estado', type: 'text', value: (m) => (m.deactivatedAt ? 'Baja' : 'Activo') },
  PHOTO_COLUMN,
  STAGE_COLUMN,
];

const marksOf = (m, year) => m.asistencias.filter((a) => isoDay(a.date).startsWith(year));
const presentOf = (marks) => marks.filter((a) => a.present).length;
const rate = (marks) => (marks.length ? presentOf(marks) / marks.length : null);

function attendanceColumns(year) {
  const columns = [
    ...NAME_COLUMNS,
    { title: 'Presentes', type: 'int', value: (m) => presentOf(marksOf(m, year)) },
    { title: 'Porcentaje', type: 'percent', value: (m) => rate(marksOf(m, year)) },
  ];
  const day = new Date(`${year}-01-01`);
  day.setUTCDate(7 - day.getUTCDay());
  for (; isoDay(day).startsWith(year); day.setUTCDate(day.getUTCDate() + 7)) {
    const time = day.getTime();
    columns.push({
      title: serial(time),
      type: 'text',
      value: (m) => {
        const mark = m.asistencias.find((a) => a.date.getTime() === time);
        return mark && (mark.present ? 'P' : 'A');
      },
    });
  }
  return columns;
}

function summary(people) {
  const year = currentYear();
  const row = (name, group, withRate) => {
    const active = group.filter((m) => !m.deactivatedAt);
    return [
      name,
      active.length,
      group.filter((m) => cordobaDay(m.createdAt).startsWith(year)).length,
      withRate ? rate(active.flatMap((m) => marksOf(m, year))) : null,
    ];
  };
  const inStage = (slug) => people.filter((m) => m.stageSlug === slug);
  return {
    columns: [
      { title: 'Etapa', type: 'text' },
      { title: 'Chicos activos', type: 'int' },
      { title: `Inscripciones ${year}`, type: 'int' },
      { title: `Asistencia ${year}`, type: 'percent' },
    ],
    rows: [
      ...listStages().map(({ slug, name }) => row(name, inStage(slug), true)),
      row('Sin etapa', inStage(null), false),
    ],
    notes: [
      'Esta planilla la escribe el sitio. Lo que cambies a mano en sus hojas se pierde.',
      'Si querés agregar algo tuyo, usá otra hoja: el sitio no la toca.',
      'Tiene datos de menores: dejala en "Restringido" y compartila solo con la administración.',
    ],
  };
}

function sheetContent(key, people) {
  if (key === 'resumen') return summary(people);
  const [slug, kind, year] = key.split(':');
  const table = (columns, group) => ({
    columns,
    rows: group.map((m) => columns.map((c) => c.value(m))),
  });
  const active = people.filter((m) => !m.deactivatedAt);

  if (key === 'sin-etapa') {
    const columns = [...CHILD_COLUMNS, ENROLLED_ON, PHOTO_COLUMN, STAGE_COLUMN];
    return table(columns, active.filter((m) => m.stageSlug === null));
  }
  if (kind === 'chicos') return table(CHILD_COLUMNS, active.filter((m) => m.stageSlug === slug));
  if (kind === 'inscripciones') {
    return table(ENROLLMENT_COLUMNS, people.filter((m) => m.stageSlug === slug));
  }
  // De años anteriores queda quien estuvo en esa etapa, aunque hoy esté en otra o de baja.
  const group =
    year === currentYear()
      ? active.filter((m) => m.stageSlug === slug)
      : people.filter((m) => marksOf(m, year).some((a) => a.lista.stageSlug === slug));
  return table(attendanceColumns(year), group);
}

/** Todo lo que deja la hoja igual a la base, sin importar cómo estaba. */
function writeRequests(key, sheetId, people) {
  const { columns, rows, notes = [] } = sheetContent(key, people);
  const isSummary = key === 'resumen';
  const top = isSummary
    ? ['Última actualización', serial(Date.now() - CORDOBA_OFFSET_MS), 'Edades al', dateSerial(today())]
    : ['Datos y edades al', dateSerial(today())];
  const values = [
    top,
    columns.map((c) => c.title),
    ...rows,
    ...(notes.length ? [[]] : []),
    ...notes.map((note) => [note]),
  ];
  // Google no deja fijar todas las filas: siempre queda al menos una libre.
  const rowCount = Math.max(values.length, HEADER_ROW + 2);
  const tableEnd = Math.max(HEADER_ROW + 1 + rows.length, HEADER_ROW + 2);
  const range = (startRowIndex, endRowIndex, startColumnIndex, endColumnIndex) => ({
    sheetId,
    startRowIndex,
    endRowIndex,
    startColumnIndex,
    endColumnIndex,
  });
  const format = (where, userEnteredFormat) => ({
    repeatCell: {
      range: where,
      cell: { userEnteredFormat },
      fields: Object.keys(userEnteredFormat).map((f) => `userEnteredFormat.${f}`).join(','),
    },
  });

  return [
    {
      updateSheetProperties: {
        properties: {
          sheetId,
          ...tabColor(key),
          gridProperties: {
            rowCount,
            columnCount: columns.length,
            frozenRowCount: HEADER_ROW + 1,
            frozenColumnCount: isSummary ? 0 : 2,
          },
        },
        fields:
          'tabColorStyle,gridProperties(rowCount,columnCount,frozenRowCount,frozenColumnCount)',
      },
    },
    {
      // Con range, lo que las filas no cubren queda vacío.
      updateCells: {
        range: { sheetId },
        rows: values.map((row) => ({ values: row.map(cell) })),
        fields: 'userEnteredValue,userEnteredFormat,dataValidation,note',
      },
    },
    ...columns.map(({ type }, i) =>
      format(range(HEADER_ROW + 1, tableEnd, i, i + 1), { numberFormat: FORMATS[type] })
    ),
    format(range(HEADER_ROW, HEADER_ROW + 1, 0, columns.length), {
      textFormat: { bold: true },
      numberFormat: FORMATS.shortDate,
    }),
    format(range(0, 1, 1, 2), { numberFormat: isSummary ? FORMATS.dateTime : FORMATS.date }),
    ...(isSummary ? [format(range(0, 1, 3, 4), { numberFormat: FORMATS.date })] : []),
    {
      setBasicFilter: { filter: { range: range(HEADER_ROW, tableEnd, 0, columns.length) } },
    },
    {
      autoResizeDimensions: {
        dimensions: { sheetId, dimension: 'COLUMNS', startIndex: 0, endIndex: columns.length },
      },
    },
    ...(isSummary
      ? [
          {
            // Las aclaraciones de abajo son largas: sin esto ensanchan la primera columna.
            updateDimensionProperties: {
              range: { sheetId, dimension: 'COLUMNS', startIndex: 0, endIndex: 1 },
              properties: { pixelSize: 200 },
              fields: 'pixelSize',
            },
          },
        ]
      : []),
  ];
}

module.exports = { PROTECTION, currentYear, baseKeys, sheetTitle, tabColor, loadPeople, writeRequests };
