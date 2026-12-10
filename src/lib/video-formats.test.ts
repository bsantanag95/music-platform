import { describe, expect, it } from "vitest";
import { isVideoFormat, releaseGroupHasVideo } from "./video-formats";

const edition = (mbid: string, status: string | null, formats: string[]) => ({ mbid, status, formats });

describe("isVideoFormat", () => {
  it("reconoce los medios de video de MusicBrainz", () => {
    for (const f of ["DVD-Video", "DVD", "Blu-ray", "Blu-ray-R", "HD DVD", "VHS", "VCD", "SVCD", "LaserDisc", "Betamax", "UMD"]) {
      expect(isVideoFormat(f), f).toBe(true);
    }
  });

  it("no toma por video el audio ni los CD de nombre parecido", () => {
    for (const f of ["CD", "DVD-Audio", "Blu-spec CD", "SACD", '12" Vinyl', "Digital Media", "Cassette", "Hybrid SACD (CD layer)"]) {
      expect(isVideoFormat(f), f).toBe(false);
    }
  });
});

describe("releaseGroupHasVideo", () => {
  it("DVD de concierto: video", () => {
    expect(releaseGroupHasVideo([edition("a", "Official", ["DVD-Video"])], null)).toBe(true);
  });

  it("solo CD y vinilo: no video", () => {
    expect(releaseGroupHasVideo([edition("a", "Official", ["CD"]), edition("b", "Official", ['12" Vinyl'])], "a")).toBe(false);
  });

  it("edición de lujo CD + DVD: video", () => {
    expect(releaseGroupHasVideo([edition("a", "Official", ["CD"]), edition("b", "Official", ["CD", "DVD-Video"])], "a")).toBe(true);
  });

  it("bootleg en DVD que no es la representativa: no video", () => {
    expect(releaseGroupHasVideo([edition("a", "Official", ["CD"]), edition("b", "Bootleg", ["DVD"])], "a")).toBe(false);
  });

  it("la representativa cuenta aunque no sea oficial", () => {
    expect(releaseGroupHasVideo([edition("b", "Promotion", ["DVD"])], "b")).toBe(true);
  });

  it("sin ediciones: desconocido", () => {
    expect(releaseGroupHasVideo([], null)).toBeNull();
  });
});
