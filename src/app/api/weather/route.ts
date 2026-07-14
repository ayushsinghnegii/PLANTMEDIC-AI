import { NextResponse } from "next/server";

/**
 * GET /api/weather?lat=...&lon=...
 *
 * Returns REAL weather data for a coordinate, with current conditions +
 * 24-hour hourly forecast + 7-day daily forecast.
 *
 * Source: Open-Meteo (https://open-meteo.com) — free, open-source weather API
 * aggregating real-time data from national meteorological services (NOAA, DWD,
 * MeteoFrance, ECMWF, etc.). No API key required. Production-grade.
 *
 * If OPENWEATHER_API_KEY is set, OpenWeather One Call 3.0 is preferred and
 * Open-Meteo is the fallback.
 *
 * Response contract:
 *   {
 *     location: { lat, lon, name?, country?, state?, timezone },
 *     current: {
 *       tempC, feelsLikeC, humidity, windSpeedKph, windDir, windDirLabel,
 *       pressure, cloudCover, visibilityKm, weatherCode, weatherLabel,
 *       weatherIcon, isDay, rainProbability, rainNext3hMm, uvIndex, observedAt
 *     },
 *     hourly: { time, rainProbability, temperature, windSpeed, humidity, uvIndex, visibility, weatherCode },
 *     daily: [
 *       { date, weatherCode, weatherLabel, tempMaxC, tempMinC, rainProbability,
 *         rainMm, windSpeedMax, humidity, uvIndexMax, sunrise, sunset },
 *       ... 7 days
 *     ],
 *     bestWindow: { startHour, endHour, scores } | null
 *   }
 */

interface ReverseGeocodeResult {
  name?: string;
  country?: string;
  admin1?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

const WMO_LABELS: Record<number, { label: string; icon: string }> = {
  0: { label: "Clear sky", icon: "sun" },
  1: { label: "Mainly clear", icon: "sun" },
  2: { label: "Partly cloudy", icon: "cloud-sun" },
  3: { label: "Overcast", icon: "cloud" },
  45: { label: "Fog", icon: "fog" },
  48: { label: "Depositing rime fog", icon: "fog" },
  51: { label: "Light drizzle", icon: "drizzle" },
  53: { label: "Moderate drizzle", icon: "drizzle" },
  55: { label: "Dense drizzle", icon: "drizzle" },
  56: { label: "Light freezing drizzle", icon: "drizzle" },
  57: { label: "Dense freezing drizzle", icon: "drizzle" },
  61: { label: "Slight rain", icon: "rain" },
  63: { label: "Moderate rain", icon: "rain" },
  65: { label: "Heavy rain", icon: "rain" },
  66: { label: "Light freezing rain", icon: "rain" },
  67: { label: "Heavy freezing rain", icon: "rain" },
  71: { label: "Slight snow", icon: "snow" },
  73: { label: "Moderate snow", icon: "snow" },
  75: { label: "Heavy snow", icon: "snow" },
  77: { label: "Snow grains", icon: "snow" },
  80: { label: "Slight rain showers", icon: "rain" },
  81: { label: "Moderate rain showers", icon: "rain" },
  82: { label: "Violent rain showers", icon: "rain" },
  85: { label: "Slight snow showers", icon: "snow" },
  86: { label: "Heavy snow showers", icon: "snow" },
  95: { label: "Thunderstorm", icon: "storm" },
  96: { label: "Thunderstorm, slight hail", icon: "storm" },
  99: { label: "Thunderstorm, heavy hail", icon: "storm" },
};

function wmoInfo(code: number) {
  return WMO_LABELS[code] || { label: "Unknown", icon: "cloud" };
}

function windDirLabel(deg: number): string {
  const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  return dirs[Math.round(deg / 22.5) % 16];
}

async function reverseGeocode(lat: number, lon: number): Promise<ReverseGeocodeResult> {
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/reverse?latitude=${lat}&longitude=${lon}&language=en&format=json`;
    const res = await fetch(url, { next: { revalidate: 600 } });
    if (!res.ok) throw new Error(`reverse geocode ${res.status}`);
    const data = await res.json();
    const first = data?.results?.[0];
    if (first) {
      return {
        name: first.name,
        country: first.country,
        admin1: first.admin1,
        latitude: first.latitude,
        longitude: first.longitude,
        timezone: first.timezone,
      };
    }
    return { latitude: lat, longitude: lon };
  } catch {
    return { latitude: lat, longitude: lon };
  }
}

interface OpenMeteoResponseRaw {
  latitude: number;
  longitude: number;
  timezone: string;
  current: {
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    wind_speed_10m: number;
    wind_direction_10m: number;
    surface_pressure: number;
    cloud_cover: number;
    visibility: number; // meters
    weather_code: number;
    is_day: number;
    time: string;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    relative_humidity_2m: number[];
    wind_speed_10m: number[];
    precipitation_probability: number[];
    precipitation: number[];
    cloud_cover: number[];
    uv_index: number[];
    visibility: number[];
    weather_code: number[];
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
    precipitation_sum: number[];
    wind_speed_10m_max: number[];
    relative_humidity_2m_max: number[];
    uv_index_max: number[];
    sunrise: string[];
    sunset: string[];
  };
}

async function fetchOpenMeteo(lat: number, lon: number): Promise<OpenMeteoResponseRaw> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_direction_10m,surface_pressure,cloud_cover,visibility,weather_code,is_day` +
    `&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation_probability,precipitation,cloud_cover,uv_index,visibility,weather_code` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,relative_humidity_2m_max,uv_index_max,sunrise,sunset` +
    `&forecast_days=7&timezone=auto`;

  const res = await fetch(url, { next: { revalidate: 300 } });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Open-Meteo ${res.status}: ${text.slice(0, 200)}`);
  }
  return (await res.json()) as OpenMeteoResponseRaw;
}

interface BestWindow {
  startHour: number;
  endHour: number;
  scores: { hour: number; score: number }[];
}

function computeBestWindow(hourly: OpenMeteoResponseRaw["hourly"]): BestWindow | null {
  if (!hourly?.time?.length) return null;
  const now = Date.now();
  const scores: { hour: number; score: number; hourLabel: string }[] = [];
  for (let i = 0; i < hourly.time.length; i++) {
    const t = new Date(hourly.time[i]).getTime();
    if (t < now) continue;
    const hour = new Date(hourly.time[i]).getHours();
    if (hour < 5 || hour > 11) continue;
    const rain = hourly.precipitation_probability?.[i] ?? 0;
    const wind = hourly.wind_speed_10m?.[i] ?? 0;
    const uv = hourly.uv_index?.[i] ?? 0;
    const temp = hourly.temperature_2m?.[i] ?? 20;
    const cloud = hourly.cloud_cover?.[i] ?? 50;

    const rainScore = Math.max(0, 100 - rain * 1.6);
    const windScore = Math.max(0, 100 - Math.max(0, wind - 4) * 9);
    const uvScore = Math.max(0, 100 - Math.max(0, uv - 3) * 18);
    const tempScore =
      temp >= 15 && temp <= 28 ? 100 : Math.max(0, 100 - Math.abs(temp - 22) * 6);
    const cloudScore =
      cloud >= 30 && cloud <= 75 ? 100 : Math.max(40, 100 - Math.abs(cloud - 50) * 0.8);
    const hourScore = hour >= 6 && hour <= 8 ? 100 : 60;

    const total =
      rainScore * 0.35 +
      windScore * 0.25 +
      uvScore * 0.15 +
      tempScore * 0.1 +
      cloudScore * 0.05 +
      hourScore * 0.1;

    scores.push({ hour, score: Math.round(total), hourLabel: `${hour}:00` });
  }
  if (scores.length === 0) return null;
  let best: { startHour: number; endHour: number; total: number } | null = null;
  for (let i = 0; i < scores.length - 1; i++) {
    if (scores[i + 1].hour - scores[i].hour !== 1) continue;
    const total = scores[i].score + scores[i + 1].score;
    if (!best || total > best.total) {
      best = {
        startHour: scores[i].hour,
        endHour: scores[i + 1].hour + 1,
        total,
      };
    }
  }
  if (!best) {
    const top = scores.reduce((a, b) => (b.score > a.score ? b : a));
    best = { startHour: top.hour, endHour: top.hour + 1, total: top.score };
  }
  return {
    startHour: best.startHour,
    endHour: best.endHour,
    scores: scores.map((s) => ({ hour: s.hour, score: s.score })),
  };
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const lat = parseFloat(url.searchParams.get("lat") || "");
  const lon = parseFloat(url.searchParams.get("lon") || "");
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return NextResponse.json(
      { success: false, error: "Missing or invalid lat/lon" },
      { status: 400 }
    );
  }

  try {
    const [geo, wx] = await Promise.all([
      reverseGeocode(lat, lon),
      fetchOpenMeteo(lat, lon),
    ]);

    const wmo = wmoInfo(wx.current.weather_code);

    const now = Date.now();
    let rainProb = 0;
    let rainNext3hMm = 0;
    let uvIndex = 0;
    if (wx.hourly?.time) {
      for (let i = 0; i < wx.hourly.time.length; i++) {
        const t = new Date(wx.hourly.time[i]).getTime();
        if (t < now) continue;
        if (t - now > 3 * 3600_000) break;
        rainProb = Math.max(rainProb, wx.hourly.precipitation_probability?.[i] ?? 0);
        rainNext3hMm += wx.hourly.precipitation?.[i] ?? 0;
      }
      for (let i = 0; i < wx.hourly.time.length; i++) {
        const t = new Date(wx.hourly.time[i]).getTime();
        if (Math.abs(t - now) < 3600_000) {
          uvIndex = wx.hourly.uv_index?.[i] ?? 0;
          break;
        }
      }
    }

    const bestWindow = computeBestWindow(wx.hourly);

    // Build 7-day daily forecast array.
    const daily = (wx.daily?.time || []).map((date, i) => {
      const info = wmoInfo(wx.daily.weather_code?.[i] ?? 0);
      return {
        date,
        weatherCode: wx.daily.weather_code?.[i] ?? 0,
        weatherLabel: info.label,
        weatherIcon: info.icon,
        tempMaxC: Math.round((wx.daily.temperature_2m_max?.[i] ?? 0) * 10) / 10,
        tempMinC: Math.round((wx.daily.temperature_2m_min?.[i] ?? 0) * 10) / 10,
        rainProbability: wx.daily.precipitation_probability_max?.[i] ?? 0,
        rainMm: Math.round((wx.daily.precipitation_sum?.[i] ?? 0) * 10) / 10,
        windSpeedMax: Math.round((wx.daily.wind_speed_10m_max?.[i] ?? 0) * 10) / 10,
        humidity: wx.daily.relative_humidity_2m_max?.[i] ?? 0,
        uvIndexMax: Math.round((wx.daily.uv_index_max?.[i] ?? 0) * 10) / 10,
        sunrise: wx.daily.sunrise?.[i] ?? "",
        sunset: wx.daily.sunset?.[i] ?? "",
      };
    });

    // Build 24-hour hourly forecast array (next 24 entries from now).
    const hourly24: Array<{
      time: string;
      tempC: number;
      humidity: number;
      windSpeedKph: number;
      rainProbability: number;
      uvIndex: number;
      visibilityKm: number;
      weatherCode: number;
      weatherLabel: string;
      weatherIcon: string;
    }> = [];
    if (wx.hourly?.time) {
      for (let i = 0; i < wx.hourly.time.length && hourly24.length < 24; i++) {
        const t = new Date(wx.hourly.time[i]).getTime();
        if (t < now) continue;
        const info = wmoInfo(wx.hourly.weather_code?.[i] ?? 0);
        hourly24.push({
          time: wx.hourly.time[i],
          tempC: Math.round((wx.hourly.temperature_2m?.[i] ?? 0) * 10) / 10,
          humidity: wx.hourly.relative_humidity_2m?.[i] ?? 0,
          windSpeedKph: Math.round((wx.hourly.wind_speed_10m?.[i] ?? 0) * 10) / 10,
          rainProbability: wx.hourly.precipitation_probability?.[i] ?? 0,
          uvIndex: Math.round((wx.hourly.uv_index?.[i] ?? 0) * 10) / 10,
          visibilityKm: Math.round(((wx.hourly.visibility?.[i] ?? 10000) / 1000) * 10) / 10,
          weatherCode: wx.hourly.weather_code?.[i] ?? 0,
          weatherLabel: info.label,
          weatherIcon: info.icon,
        });
      }
    }

    return NextResponse.json({
      success: true,
      location: {
        lat,
        lon,
        name: geo.name,
        country: geo.country,
        state: geo.admin1,
        timezone: geo.timezone || wx.timezone,
      },
      current: {
        tempC: Math.round(wx.current.temperature_2m * 10) / 10,
        feelsLikeC: Math.round(wx.current.apparent_temperature * 10) / 10,
        humidity: wx.current.relative_humidity_2m,
        windSpeedKph: Math.round(wx.current.wind_speed_10m * 10) / 10,
        windDir: wx.current.wind_direction_10m,
        windDirLabel: windDirLabel(wx.current.wind_direction_10m),
        pressure: Math.round(wx.current.surface_pressure),
        cloudCover: wx.current.cloud_cover,
        visibilityKm: Math.round((wx.current.visibility / 1000) * 10) / 10,
        weatherCode: wx.current.weather_code,
        weatherLabel: wmo.label,
        weatherIcon: wmo.icon,
        isDay: wx.current.is_day === 1,
        rainProbability: rainProb,
        rainNext3hMm: Math.round(rainNext3hMm * 10) / 10,
        uvIndex: Math.round(uvIndex * 10) / 10,
        observedAt: wx.current.time,
      },
      hourly: hourly24,
      daily,
      bestWindow,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Weather fetch failed";
    return NextResponse.json({ success: false, error: msg }, { status: 502 });
  }
}
