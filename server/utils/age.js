const cordobaDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Argentina/Cordoba',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Hoy en Córdoba, "YYYY-MM-DD": el servidor corre en UTC. */
function today() {
  return cordobaDay.format(new Date());
}

/** Años cumplidos a hoy; birthDate es "YYYY-MM-DD". */
function ageOf(birthDate) {
  const now = today();
  const hadBirthday = now.slice(5) >= birthDate.slice(5);
  return Number(now.slice(0, 4)) - Number(birthDate.slice(0, 4)) - (hadBirthday ? 0 : 1);
}

module.exports = { today, ageOf };
