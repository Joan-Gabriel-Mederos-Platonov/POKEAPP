// Dificultad de 1 a 5, dibujada como Poké Balls.
export default function Difficulty({ level }: { level: number }) {
  return (
    <span className="difficulty" title={`Dificultad ${level} de 5`} aria-label={`Dificultad ${level} de 5`}>
      {[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= level ? "on" : ""} />)}
    </span>
  );
}
