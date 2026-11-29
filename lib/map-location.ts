/** Coordinates stay in the caller's marker. clearWatch also ignores queued fixes. */
export function watchDevice(
  provider: Pick<Geolocation, "watchPosition" | "clearWatch">,
  onFix: PositionCallback,
  onUnavailable: () => void,
) {
  let active = true;
  let receivedFix = false;
  let handle: number | undefined;
  const stop = () => {
    active = false;
    if (handle !== undefined) provider.clearWatch(handle);
    handle = undefined;
  };
  const failed = (error?: GeolocationPositionError) => {
    if (!active) return;
    // A temporary timeout after a fix leaves the last timestamp visible.
    // The watch can still receive later fixes. Permission revocation always stops it.
    if (receivedFix && error && error.code !== 1) return;
    stop();
    onUnavailable();
  };
  try {
    handle = provider.watchPosition(
      (position) => {
        if (active) {
          receivedFix = true;
          onFix(position);
        }
      },
      failed,
      { maximumAge: 0, timeout: 15000, enableHighAccuracy: false },
    );
    if (!active) stop();
  } catch {
    failed();
  }
  return stop;
}
