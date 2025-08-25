const API_KEY = "7900ff8b";
let currentMovieId = null;

/* =============== Helpers =============== */
function uniqueByImdb(list) {
  const seen = new Set();
  return list.filter(m => {
    if (!m || !m.imdbID || seen.has(m.imdbID)) return false;
    seen.add(m.imdbID);
    return true;
  });
}

function attachCardClicks(scopeSelector) {
  document.querySelectorAll(`${scopeSelector} .movie-card`).forEach(card => {
    card.addEventListener("click", () => fetchMovieDetails(card.getAttribute("data-id")));
  });
}

/* =============== Top Picks =============== */
async function fetchTopPicks() {
  // Popular seed terms to mimic trending/popular content
  const seeds = [
    "Avengers", "Batman", "Spider", "Mission", "Matrix",
    "Harry", "Lord", "Star", "King", "War", "Fast", "Pirates",
    "Inception", "Interstellar", "Frozen", "Toy", "Bond"
  ];

  // Randomly choose 4 seeds to diversify results
  const shuffled = seeds.sort(() => Math.random() - 0.5).slice(0, 4);
  const all = [];

  for (const term of shuffled) {
    try {
      const res = await fetch(`https://www.omdbapi.com/?apikey=${API_KEY}&s=${encodeURIComponent(term)}`);
      const data = await res.json();
      if (data && data.Search) {
        all.push(...data.Search);
      }
    } catch (e) {
      console.error("Top Picks fetch error:", e);
    }
  }

  // Dedupe + shuffle + cap
  const picks = uniqueByImdb(all).sort(() => Math.random() - 0.5).slice(0, 18);

  const topEl = document.getElementById("top-picks");
  if (!picks.length) {
    topEl.innerHTML = `<p style="color:#aaa; padding:10px;">No Top Picks right now</p>`;
  } else {
    topEl.innerHTML = picks.map(movie => `
      <div class="movie-card" data-id="${movie.imdbID}">
        <img src="${movie.Poster !== "N/A" ? movie.Poster : "https://via.placeholder.com/300x450?text=No+Image"}" alt="Poster">
        <h3>${movie.Title}</h3>
        <p>${movie.Year || ""}</p>
      </div>
    `).join("");
    attachCardClicks("#top-picks");
  }
}

/* =============== Search =============== */
document.getElementById("search-btn").addEventListener("click", searchHandler);

async function searchHandler() {
  const query = document.getElementById("search-input").value.trim();
  if (!query) return;

  const moviesEl = document.getElementById("movies");
  moviesEl.innerHTML = `<p style="color:#aaa; padding:10px;">Loading...</p>`;

  try {
    const res = await fetch(`https://www.omdbapi.com/?apikey=${API_KEY}&s=${encodeURIComponent(query)}`);
    const data = await res.json();

    if (data.Search) {
      moviesEl.innerHTML = data.Search.map(movie => `
        <div class="movie-card" data-id="${movie.imdbID}">
          <img src="${movie.Poster !== "N/A" ? movie.Poster : "https://via.placeholder.com/300x450?text=No+Image"}" alt="Poster">
          <h3>${movie.Title}</h3>
          <p>${movie.Year}</p>
        </div>
      `).join("");
      attachCardClicks("#movies");
    } else {
      moviesEl.innerHTML = "<p style='color:#aaa; padding:10px;'>No movies found</p>";
    }
  } catch (err) {
    console.error(err);
    moviesEl.innerHTML = "<p style='color:#aaa; padding:10px;'>Error fetching results</p>";
  }
}

/* =============== Details Modal =============== */
async function fetchMovieDetails(movieId) {
  currentMovieId = movieId;
  try {
    const res = await fetch(`https://www.omdbapi.com/?apikey=${API_KEY}&i=${movieId}&plot=full`);
    const movie = await res.json();

    document.getElementById("modal-poster").src =
      movie.Poster !== "N/A" ? movie.Poster : "https://via.placeholder.com/600x900?text=No+Image";
    document.getElementById("modal-title").textContent = movie.Title || "";
    document.getElementById("modal-year").textContent = movie.Year || "";
    document.getElementById("modal-rating").textContent = movie.imdbRating || "N/A";
    document.getElementById("modal-plot").textContent = movie.Plot || "";

    document.getElementById("movie-modal").style.display = "flex";
    saveToContinueWatching(movie);
  } catch (e) {
    console.error("Details fetch error:", e);
  }
}

/* =============== Continue Watching / Watched =============== */
function saveToContinueWatching(movie) {
  let list = JSON.parse(localStorage.getItem("continueWatching")) || [];
  if (!list.find(x => x.imdbID === movie.imdbID)) {
    list.push({
      imdbID: movie.imdbID,
      Title: movie.Title,
      Poster: movie.Poster,
      imdbRating: movie.imdbRating,
      Year: movie.Year,
      progress: 0
    });
  }
  localStorage.setItem("continueWatching", JSON.stringify(list));
  renderContinueWatching();
}

function renderContinueWatching() {
  const list = JSON.parse(localStorage.getItem("continueWatching")) || [];
  const continueEl = document.getElementById("continue-list");
  const watchedEl = document.getElementById("watched-list");

  const inProgress = list.filter(m => (m.progress || 0) < 100);
  const watched = list.filter(m => (m.progress || 0) >= 100);

  // Continue Watching
  continueEl.innerHTML = inProgress.length
    ? inProgress.map(m => `
      <div class="movie-card" data-id="${m.imdbID}">
        <img src="${m.Poster !== "N/A" ? m.Poster : "https://via.placeholder.com/300x450?text=No+Image"}" alt="Poster">
        <h3>${m.Title}</h3>
        <p>⭐ ${m.imdbRating || "N/A"}</p>
        <div class="progress-bar"><div class="progress" style="width:${m.progress || 0}%"></div></div>
      </div>
    `).join("")
    : `<p style="color:#aaa; padding:10px;">No movies in progress</p>`;

  // Watched
  watchedEl.innerHTML = watched.length
    ? watched.map(m => `
      <div class="movie-card" data-id="${m.imdbID}">
        <img src="${m.Poster !== "N/A" ? m.Poster : "https://via.placeholder.com/300x450?text=No+Image"}" alt="Poster">
        <h3>${m.Title}</h3>
        <p>⭐ ${m.imdbRating || "N/A"}</p>
        <p style="color:#4caf50; font-size:0.9em; margin:6px;">Finished ✔</p>
        <button class="remove-btn" data-id="${m.imdbID}">❌ Remove</button>
      </div>
    `).join("")
    : `<p style="color:#aaa; padding:10px;">No movies finished</p>`;

  // Click → open modal
  attachCardClicks("#continue-list");
  attachCardClicks("#watched-list");

  // Remove buttons
  document.querySelectorAll(".remove-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = btn.getAttribute("data-id");
      let updated = (JSON.parse(localStorage.getItem("continueWatching")) || []).filter(m => m.imdbID !== id);
      localStorage.setItem("continueWatching", JSON.stringify(updated));
      renderContinueWatching();
    });
  });
}

/* =============== Modal close & update progress =============== */
const modal = document.getElementById("movie-modal");
document.getElementById("close-modal").onclick = () => { modal.style.display = "none"; updateProgress(); };
window.onclick = (e) => { if (e.target === modal) { modal.style.display = "none"; updateProgress(); } };

function updateProgress() {
  let list = JSON.parse(localStorage.getItem("continueWatching")) || [];
  let movie = list.find(m => m.imdbID === currentMovieId);
  if (movie) {
    movie.progress = Math.min((movie.progress || 0) + 20, 100);
    localStorage.setItem("continueWatching", JSON.stringify(list));
    renderContinueWatching();
  }
}

/* =============== Carousel controls (buttons + keyboard) =============== */
function wireCarousels() {
  document.querySelectorAll(".carousel-container").forEach(container => {
    const list = container.querySelector(".movies-list");
    const left = container.querySelector(".arrow.left");
    const right = container.querySelector(".arrow.right");
    if (!list || !left || !right) return;

    left.addEventListener("click", () => list.scrollBy({ left: -300, behavior: "smooth" }));
    right.addEventListener("click", () => list.scrollBy({ left: 300, behavior: "smooth" }));

    // subtle edge-bounce animation
    list.addEventListener("scroll", () => {
      container.classList.add("scrolled");
      clearTimeout(list._fadeTimer);
      list._fadeTimer = setTimeout(() => container.classList.remove("scrolled"), 400);
    });
  });
}

document.addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
    document.querySelectorAll(".movies-list").forEach(carousel => {
      carousel.scrollBy({ left: e.key === "ArrowRight" ? 300 : -300, behavior: "smooth" });
    });
  }
});

/* =============== Init =============== */
(async function init() {
  renderContinueWatching();
  wireCarousels();
  await fetchTopPicks();
  wireCarousels(); // re-wire in case Top Picks rendered after
})();
