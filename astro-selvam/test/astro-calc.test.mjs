import test from "node:test";
import assert from "node:assert/strict";
import {
  DIVISIONAL_KEYS,
  computeChart,
  computeCompatibility,
  computeHora,
  computePanchang,
  computeTransits,
} from "../lib/astro-calc.mjs";

test("computeChart calculates full divisional charts, dignity, aspects, dasa timeline, and 337-bindu SAV", () => {
  const res = computeChart({
    name: "Arjun",
    dob: "15/08/1995",
    btime: "09:30:00",
    latitude: 13.0827,
    longitude: 80.2707,
    timezone: 5.5,
    timezoneName: "Asia/Kolkata",
    cityName: "Chennai, Tamil Nadu, India",
    ayanamsaMode: "lahiri",
    unknownTime: false,
  });
  assert.equal(res.ok, true);
  assert.equal(res.bodies.length, 10);
  assert.equal(res.houses.length, 12);
  assert.equal(res.dasaTimeline.length, 9);
  assert.equal(res.dasaTimeline[0].antardasas.length > 0, true);
  assert.equal(res.ashtakavarga.includesLagna, true);
  assert.equal(res.ashtakavarga.totalBindus, 337);
  for (const dk of DIVISIONAL_KEYS) {
    assert.equal(Number.isInteger(res.bodies[0].divisions[dk]), true, `missing ${dk}`);
  }
});

test("computeChart omits lagna, houses, and higher divisions when birth time is unknown", () => {
  const res = computeChart({
    name: "Kavya",
    dob: "22/04/1998",
    latitude: 13.0827,
    longitude: 80.2707,
    timezone: 5.5,
    unknownTime: true,
  });
  assert.equal(res.ok, true);
  assert.equal(res.subject.unknownTime, true);
  assert.equal(res.summary.lagnaRasiIndex, null);
  assert.equal(res.houses.length, 0);
  assert.equal(res.bodies[0].divisions.d9, null);
  assert.equal(res.bodies[0].divisions.d60, null);
  assert.equal(res.ashtakavarga.includesLagna, false);
});

test("computeChart rejects invalid calendar dates", () => {
  const res = computeChart({
    dob: "31/02/1995",
    btime: "09:30:00",
    latitude: 13.0827,
    longitude: 80.2707,
    timezone: 5.5,
  });
  assert.equal(res.ok, false);
  assert.equal(res.errorCode, "INVALID_DATE");
});

test("computeTransits computes planetary gochara relative to natal Moon", () => {
  const natal = computeChart({
    dob: "15/08/1995",
    btime: "09:30:00",
    latitude: 13.0827,
    longitude: 80.2707,
    timezone: 5.5,
  });
  const tr = computeTransits({
    natalChart: natal,
    targetDateStr: "2026-12-06",
    tzHours: 5.5,
  });
  assert.equal(tr.ok, true);
  assert.equal(tr.transits.length, 9);
  assert.equal(tr.transits[0].fromMoonHouse >= 1 && tr.transits[0].fromMoonHouse <= 12, true);
});

test("computePanchang & computeHora produce 24 continuous horas from sunrise", () => {
  const pan = computePanchang({
    date: "06/12/2026",
    latitude: 13.0827,
    longitude: 80.2707,
    timezone: 5.5,
    cityName: "Chennai",
  });
  assert.equal(pan.ok, true);
  assert.ok(pan.sunrise.time24.startsWith("06:"));
  assert.ok(pan.sunset.time24.startsWith("17:"));

  const hora = computeHora({
    date: "06/12/2026",
    latitude: 13.0827,
    longitude: 80.2707,
    timezone: 5.5,
    cityName: "Chennai",
  });
  assert.equal(hora.ok, true);
  assert.equal(hora.horas.length, 24);
  assert.equal(hora.horas[0].ruler, "sun");
});

test("computeCompatibility returns non-deterministic Porutham checks", () => {
  const res = computeCompatibility({
    person1: { dob: "15/08/1995", btime: "09:30:00", latitude: 13.0827, longitude: 80.2707, timezone: 5.5 },
    person2: { dob: "20/11/1997", unknownTime: true, latitude: 9.9252, longitude: 78.1198, timezone: 5.5 },
  });
  assert.equal(res.ok, true);
  assert.equal(res.totalChecks, 9);
  assert.equal(res.anyUnknownTime, true);
});
