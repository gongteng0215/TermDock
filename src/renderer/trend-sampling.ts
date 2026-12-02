/** Preserve extrema and discontinuities. Original indices remain x coordinates,
 * and original samples remain available for hover/statistics/export. */
export function trendSampleIndices<T>(points: readonly T[], read: (point: T) => number,
  gap: (point: T) => boolean, buckets = 400): number[] {
  if (points.length <= buckets * 4) return points.map((_, index) => index);
  const selected = new Set<number>([0, points.length - 1]);
  const stride = points.length / buckets;
  for (let bucket = 0; bucket < buckets; bucket += 1) {
    const start = Math.floor(bucket * stride);
    const end = Math.min(points.length, Math.floor((bucket + 1) * stride));
    let low = start, high = start, firstGap = -1, lastGap = -1;
    for (let index = start; index < end; index += 1) {
      if (read(points[index]) < read(points[low])) low = index;
      if (read(points[index]) > read(points[high])) high = index;
      if (gap(points[index])) { if (firstGap < 0) firstGap = index; lastGap = index; }
    }
    selected.add(start); selected.add(Math.max(start, end - 1)); selected.add(low); selected.add(high);
    if (firstGap >= 0) { selected.add(firstGap); selected.add(lastGap); }
  }
  return [...selected].sort((a, b) => a - b);
}

export function trendStatusBuckets<T extends { collectedAt: string; unhealthySamples: number }>(points: T[], limit = 400) {
  const result: Array<{ collectedAt: string; unhealthySamples: number }> = [];
  const count = Math.min(points.length, limit);
  for (let bucket = 0; bucket < count; bucket += 1) {
    const start = Math.floor(bucket * points.length / count);
    const end = Math.floor((bucket + 1) * points.length / count);
    let unhealthySamples = 0;
    for (let index = start; index < end; index += 1) unhealthySamples += points[index].unhealthySamples;
    result.push({ collectedAt: points[start].collectedAt, unhealthySamples });
  }
  return result;
}
