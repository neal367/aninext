export function ProgressionChart({ points }: { points: { episode: number; score: number }[] }) {
  const scores = points.map((point) => point.score);
  const max = Math.max(...scores);
  const min = Math.min(...scores);
  const range = Math.max(1, max - min);
  const firstEpisode = points[0]?.episode ?? 0;
  const lastEpisode = points.at(-1)?.episode ?? firstEpisode;
  const episodeRange = Math.max(1, lastEpisode - firstEpisode);
  const polyline = points
    .map((point) => {
      const x = ((point.episode - firstEpisode) / episodeRange) * 100;
      const y = 36 - ((point.score - min) / range) * 32;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");

  return (
    <div>
      <svg
        viewBox="0 0 100 40"
        preserveAspectRatio="none"
        className="mt-2 h-16 w-full overflow-visible"
        role="img"
        aria-label={`Average score from episode ${firstEpisode} to ${lastEpisode}`}
      >
        <polyline
          points={polyline}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
          className="text-signal"
        />
      </svg>
      <div className="mt-1 flex justify-between font-mono text-[0.6875rem] tabular-nums text-muted-foreground">
        <span>Ep {firstEpisode}</span>
        <span>Ep {lastEpisode}</span>
      </div>
    </div>
  );
}

export function TrendSparkline({ values }: { values: number[] }) {
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = Math.max(1, max - min);
  const points = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * 100;
      const y = 30 - ((value - min) / range) * 26;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");

  return (
    <svg
      viewBox="0 0 100 32"
      preserveAspectRatio="none"
      className="mt-2 h-10 w-full overflow-visible"
      role="img"
      aria-label="Daily trending activity"
    >
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
        className="text-signal"
      />
    </svg>
  );
}
