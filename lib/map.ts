export type MapJob = {
  id: string;
  title: string;
  address: string;
  lat: number;
  lng: number;
  company?: string;
  district?: string;
};

type Placement = {
  id: string;
  title: string;
  address: string | null;
  lat: number | null;
  lng: number | null;
  city: string | null;
  confirmed: boolean;
  company?: string;
  district?: string;
};

// The pilot uses two curated fictional placements in central Kota Bandung.
// A new location requires independent administrative and branch review.
const demoPlacements = new Set(["-6.9175,107.6093", "-6.9097,107.6098"]);

export function publicMapJob(place: Placement): MapJob | null {
  if (
    !place.confirmed ||
    place.city !== "Kota Bandung" ||
    !place.address?.trim()
  )
    return null;
  if (
    place.lat === null ||
    place.lng === null ||
    !demoPlacements.has([place.lat, place.lng].join(","))
  )
    return null;
  return {
    id: place.id,
    title: place.title,
    address: place.address,
    lat: place.lat,
    lng: place.lng,
    company: place.company,
    district: place.district,
  };
}

export function routeToJob(job: MapJob) {
  const route = new URL("https://www.google.com/maps/dir/");
  route.searchParams.set("api", "1");
  route.searchParams.set("destination", [job.lat, job.lng].join(","));
  return route.href;
}
