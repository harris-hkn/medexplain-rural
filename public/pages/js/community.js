const HEALTH_TIPS = [
  {
    id: "nutrition-iron",
    category: "Nutrition",
    title: "Eating for iron",
    summary: "Some everyday foods contain iron, which the body needs to make healthy blood.",
    details: "Beans, lentils, meat and leafy green vegetables contain iron. If you feel unwell, ask a health worker whether you need a check-up.",
    image: "../../assets/images/nutrition.png",
    alt: "Illustration of foods for a varied diet"
  },
  {
    id: "mother-child-checkups",
    category: "Mother & Child",
    title: "Safe pregnancy basics",
    summary: "Go to pregnancy check-ups and ask for help when something feels wrong.",
    details: "Check-ups help a health worker care for the pregnant person and baby. Get medical help quickly for severe or worrying symptoms.",
    image: "../../assets/images/mother-child.png",
    alt: "Illustration of a parent and child"
  },
  {
    id: "diabetes-sugar",
    category: "Diabetes",
    title: "Understanding blood sugar",
    summary: "Blood sugar results can depend on when you last ate.",
    details: "Some blood sugar tests are taken after not eating for a set time. Ask the health worker which test you had and what the number means.",
    image: "../../assets/images/diabetes.png",
    alt: "Illustration of a blood sugar meter"
  },
  {
    id: "first-aid-burns",
    category: "First aid",
    title: "Burns: first steps",
    summary: "Cool a small burn with clean, cool running water. Know when to get help.",
    details: "Do not put butter, oil or toothpaste on a burn. Get medical help for a large or deep burn, or a burn on the face or hands.",
    image: "../../assets/images/first-aid.png",
    alt: "Illustration of a first aid box"
  },
  {
    id: "preventive-records",
    category: "Preventive Care",
    title: "Keep past reports together",
    summary: "Bringing older lab papers helps a health worker compare changes over time.",
    details: "Store printed reports or clear photos in one folder by date so you can ask how your numbers have changed since the previous visit.",
    image: "../../assets/images/report.png",
    alt: "Illustration of a medical report with colored result labels"
  },
  {
    id: "nutrition-hydration",
    category: "Nutrition",
    title: "Clean water during illness",
    summary: "Fluids help replace water and salts lost during fever or diarrhea.",
    details: "Use boiled or clean safe water and oral rehydration solution when advised by a health worker, especially for young children and older adults.",
    image: "../../assets/images/nutrition.png",
    alt: "Illustration of healthy foods and hydration"
  }
];

let activeTopic = "All";
let searchQuery = "";

function renderTips(tips) {
  const container = document.getElementById("tips-list");
  if (!container) {
    return;
  }

  container.textContent = "";

  if (tips.length === 0) {
    const emptyMsg = document.createElement("p");
    emptyMsg.className = "tip-empty";
    emptyMsg.textContent = "No health tips match your selected topic or search term.";
    container.appendChild(emptyMsg);
    return;
  }

  tips.forEach(tip => {
    const article = document.createElement("article");
    article.className = "card tip";
    article.id = tip.id;
    article.dataset.topic = tip.category;

    const img = document.createElement("img");
    img.className = "lazy-img";
    img.dataset.src = tip.image;
    img.alt = tip.alt;
    img.width = 210;
    img.height = 168;

    const body = document.createElement("div");

    const eyebrow = document.createElement("p");
    eyebrow.className = "eyebrow";
    eyebrow.textContent = tip.category;

    const heading = document.createElement("h2");
    heading.textContent = tip.title;

    const summary = document.createElement("p");
    summary.textContent = tip.summary;

    const details = document.createElement("details");
    const summaryToggle = document.createElement("summary");
    summaryToggle.textContent = "Read more";

    const detailsText = document.createElement("p");
    detailsText.textContent = tip.details;

    details.appendChild(summaryToggle);
    details.appendChild(detailsText);

    body.appendChild(eyebrow);
    body.appendChild(heading);
    body.appendChild(summary);
    body.appendChild(details);

    article.appendChild(img);
    article.appendChild(body);
    container.appendChild(article);
  });

  if (typeof window.MedExplainLazyCheck === "function") {
    window.MedExplainLazyCheck();
  }
}

function applyTipFilters() {
  const term = searchQuery.trim().toLowerCase();
  const filtered = HEALTH_TIPS.filter(tip => {
    const matchesTopic = activeTopic === "All" || tip.category === activeTopic;
    const matchesSearch =
      term === "" ||
      tip.title.toLowerCase().indexOf(term) !== -1 ||
      tip.summary.toLowerCase().indexOf(term) !== -1 ||
      tip.details.toLowerCase().indexOf(term) !== -1;
    return matchesTopic && matchesSearch;
  });
  renderTips(filtered);
}

document.addEventListener("DOMContentLoaded", () => {
  const buttonBar = document.getElementById("topic-filter-buttons");
  const searchInput = document.getElementById("tip-search");

  if (buttonBar) {
    buttonBar.addEventListener("click", e => {
      const btn = e.target.closest("button[data-topic]");
      if (!btn) {
        return;
      }
      activeTopic = btn.dataset.topic;
      buttonBar.querySelectorAll("button[data-topic]").forEach(b => {
        b.classList.remove("active");
      });
      btn.classList.add("active");
      applyTipFilters();
    });
  }

  if (searchInput) {
    searchInput.addEventListener("input", e => {
      searchQuery = e.target.value;
      applyTipFilters();
    });
  }

  applyTipFilters();
});
