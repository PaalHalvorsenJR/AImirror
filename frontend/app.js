// === Settings ===
// Haugesund-ish (endre til din plass)
const LOCATION = { lat: 59.4138, lon: 5.2680 };
// Aksjer (enkelt å bytte)
const SYMBOLS = ["AAPL", "MSFT"];

function $(id){ return document.getElementById(id); }

function startClock(){
  const clock = $("clock");
  const date = $("date");
  setInterval(() => {
    const d = new Date();
    clock.textContent = d.toLocaleTimeString("no-NO", { hour: "2-digit", minute: "2-digit" });
    date.textContent = d.toLocaleDateString("no-NO", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  }, 500);
}

async function loadWeather(){
  const res = await fetch(`/api/weather?lat=${LOCATION.lat}&lon=${LOCATION.lon}`);
  const data = await res.json();

  if (!res.ok){
    $("weather").textContent = "Feil";
    $("weatherDetails").textContent = data?.error || "Kunne ikke hente vær";
    return;
  }

  $("weather").textContent = `${Math.round(data.air_temperature)}°C`;
  const rain = (data.precipitation_1h ?? 0);
  $("weatherDetails").textContent =
    `Vind ${Math.round(data.wind_speed)} m/s · Luftfukt ${Math.round(data.relative_humidity)}% · Nedbør 1t: ${rain}mm`;
}

async function loadNews(){
  const res = await fetch(`/api/news?limit=6`);
  const data = await res.json();

  const ul = $("news");
  ul.innerHTML = "";

  (data.items || []).forEach(item => {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = item.link;
    a.target = "_blank";
    a.rel = "noreferrer";
    a.textContent = item.title;
    li.appendChild(a);
    ul.appendChild(li);
  });
}

async function loadStocks(){
  const res = await fetch(`/api/stocks?symbols=${encodeURIComponent(SYMBOLS.join(","))}`);
  const data = await res.json();

  if (!res.ok){
    $("stocks").textContent = data?.error || "Kunne ikke hente aksjer (mangler API key?)";
    return;
  }

  $("stocks").innerHTML = (data.quotes || [])
    .map(q => `${q.symbol}: ${q.price ?? "?"} (${q.change_percent ?? "?"})`)
    .join(" · ");
}

// ===== Voice (browser) =====
function setupVoice(){
  const micBtn = $("micBtn");
  const stopBtn = $("stopBtn");
  const heard = $("heard");
  const answer = $("answer");

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition){
    answer.textContent = "Tale fungerer ikke i denne nettleseren. Prøv Chrome.";
    micBtn.disabled = true;
    return;
  }

  const rec = new SpeechRecognition();
  rec.lang = "nb-NO";
  rec.interimResults = false;
  rec.continuous = false;

  rec.onresult = async (e) => {
    const text = e.results?.[0]?.[0]?.transcript?.trim() || "";
    heard.textContent = text || "—";

    const r = await fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, lat: LOCATION.lat, lon: LOCATION.lon })
    });
    const data = await r.json();
    const reply = data?.answer || "—";
    answer.textContent = reply;

    // Text-to-speech
    if ("speechSynthesis" in window){
      const u = new SpeechSynthesisUtterance(reply);
      u.lang = "nb-NO";
      window.speechSynthesis.speak(u);
    }
  };

  rec.onstart = () => {
    micBtn.disabled = true;
    stopBtn.disabled = false;
    answer.textContent = "Lytter…";
  };
  rec.onend = () => {
    micBtn.disabled = false;
    stopBtn.disabled = true;
  };

  micBtn.onclick = () => rec.start();
  stopBtn.onclick = () => rec.stop();
}

async function main(){
  startClock();
  setupVoice();

  await loadWeather();
  await loadNews();
  await loadStocks();

  // Oppdatering
  setInterval(loadWeather, 5 * 60 * 1000);
  setInterval(loadNews, 10 * 60 * 1000);
  setInterval(loadStocks, 10 * 60 * 1000);
}

main();
