export function ProgressionChart({ points }: { points: { episode: number; score: number }[] }) {
  const scores = points.map((point) => point.score);
  const max = Math.max(...scores);
  const min = Math.min(...scores);
  const range = Math.max(1, max - min);
  const flat = max === min;
  const firstEpisode = points[0]?.episode ?? 0;
  const lastEpisode = points.at(-1)?.episode ?? firstEpisode;
  const episodeRange = Math.max(1, lastEpisode - firstEpisode);
  const line = points
    .map((point) => {
      const x = ((point.episode - firstEpisode) / episodeRange) * 100;
      const y = flat ? 20 : 36 - ((point.score - min) / range) * 32;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
  const area = `0,38 ${line} 100,38`;

  return (
    <div>
      <svg
        viewBox="0 0 100 40"
        preserveAspectRatio="none"
        className="mt-2 h-14 w-full overflow-visible text-signal"
        role="img"
        aria-label={`Average score from episode ${firstEpisode} to ${lastEpisode}`}
      >
        <line
          x1="0"
          y1="38.5"
          x2="100"
          y2="38.5"
          stroke="currentColor"
          strokeOpacity="0.14"
          vectorEffect="non-scaling-stroke"
        />
        <polygon points={area} fill="currentColor" fillOpacity="0.08" />
        <polyline
          points={line}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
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
  const flat = max === min;
  const line = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * 100;
      const y = flat ? 16 : 30 - ((value - min) / range) * 26;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
  const area = `0,31.5 ${line} 100,31.5`;

  return (
    <svg
      viewBox="0 0 100 32"
      preserveAspectRatio="none"
      className="mt-2 h-12 w-full overflow-visible text-signal"
      role="img"
      aria-label="Daily trending activity"
    >
      <line
        x1="0"
        y1="31.5"
        x2="100"
        y2="31.5"
        stroke="currentColor"
        strokeOpacity="0.14"
        vectorEffect="non-scaling-stroke"
      />
      <polygon points={area} fill="currentColor" fillOpacity="0.08" />
      <polyline
        points={line}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
