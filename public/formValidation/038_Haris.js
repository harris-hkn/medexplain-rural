const NAME_REGEX = /^[A-Za-z\s]{3,50}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_REGEX = /^03\d{2}-?\d{7}$/;

function setFieldState(inputEl, errorEl, message) {
  if (message) {
    inputEl.classList.remove("input-valid");
    inputEl.classList.add("input-error");
    errorEl.textContent = message;
    return false;
  }
  inputEl.classList.remove("input-error");
  inputEl.classList.add("input-valid");
  errorEl.textContent = "";
  return true;
}

function validateFullName(input, errorEl) {
  const val = input.value.trim();
  if (val === "") {
    return setFieldState(input, errorEl, "Full name is required.");
  }
  if (!NAME_REGEX.test(val)) {
    return setFieldState(input, errorEl, "Use 3 to 50 letters and spaces only.");
  }
  return setFieldState(input, errorEl, "");
}

function validateEmail(input, errorEl) {
  const val = input.value.trim();
  if (val === "") {
    return setFieldState(input, errorEl, "Email address is required.");
  }
  if (!EMAIL_REGEX.test(val)) {
    return setFieldState(input, errorEl, "Enter a valid email address.");
  }
  return setFieldState(input, errorEl, "");
}

function validatePhone(input, errorEl) {
  const val = input.value.trim();
  if (val === "") {
    return setFieldState(input, errorEl, "Mobile phone number is required.");
  }
  if (!PHONE_REGEX.test(val)) {
    return setFieldState(input, errorEl, "Use format 03XX-XXXXXXX.");
  }
  return setFieldState(input, errorEl, "");
}

function validateAge(input, errorEl) {
  const raw = input.value.trim();
  if (raw === "") {
    return setFieldState(input, errorEl, "Patient age is required.");
  }
  const ageNum = Number(raw);
  if (isNaN(ageNum) || Math.floor(ageNum) !== ageNum) {
    return setFieldState(input, errorEl, "Age must be a whole number.");
  }
  if (ageNum < 0 || ageNum > 120) {
    return setFieldState(input, errorEl, "Age must be between 1 and 120.");
  }
  return setFieldState(input, errorEl, "");
}

function validateDistrict(selectEl, errorEl) {
  if (selectEl.value === "") {
    return setFieldState(selectEl, errorEl, "Please select a district.");
  }
  return setFieldState(selectEl, errorEl, "");
}

function validateVisitType(radios, groupEl, errorEl) {
  let selected = "";
  radios.forEach(radio => {
    if (radio.checked) {
      selected = radio.value;
    }
  });
  if (selected === "") {
    groupEl.classList.add("has-error");
    errorEl.textContent = "Please choose a preferred visit type.";
    return false;
  }
  groupEl.classList.remove("has-error");
  errorEl.textContent = "";
  return true;
}

function validateConsent(checkboxEl, groupEl, errorEl) {
  if (!checkboxEl.checked) {
    groupEl.classList.add("has-error");
    errorEl.textContent = "Please confirm that you understand this is a demo form.";
    return false;
  }
  groupEl.classList.remove("has-error");
  errorEl.textContent = "";
  return true;
}

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("visit-form");
  if (!form) {
    return;
  }

  const fullNameInput = document.getElementById("full-name");
  const emailInput = document.getElementById("email");
  const phoneInput = document.getElementById("phone");
  const ageInput = document.getElementById("age");
  const districtSelect = document.getElementById("district");
  const visitRadios = form.querySelectorAll("input[name='visitType']");
  const visitGroup = document.getElementById("visit-type-group");
  const notesInput = document.getElementById("notes");
  const consentCheckbox = document.getElementById("consent");
  const consentGroup = document.getElementById("consent-group");
  const resetBtn = document.getElementById("reset-btn");

  const fullNameError = document.getElementById("full-name-error");
  const emailError = document.getElementById("email-error");
  const phoneError = document.getElementById("phone-error");
  const ageError = document.getElementById("age-error");
  const districtError = document.getElementById("district-error");
  const visitTypeError = document.getElementById("visit-type-error");
  const consentError = document.getElementById("consent-error");

  const banner = document.getElementById("form-status-banner");
  const summarySection = document.getElementById("summary-preview");
  const summaryOutput = document.getElementById("summary-output");

  const fieldConfigs = [
    { input: fullNameInput, error: fullNameError, validator: validateFullName },
    { input: emailInput, error: emailError, validator: validateEmail },
    { input: phoneInput, error: phoneError, validator: validatePhone },
    { input: ageInput, error: ageError, validator: validateAge }
  ];

  fieldConfigs.forEach(cfg => {
    cfg.input.addEventListener("focus", () => {
      cfg.input.classList.add("is-focused");
      cfg.input.classList.remove("input-error");
      cfg.error.textContent = "";
    });

    cfg.input.addEventListener("blur", () => {
      cfg.input.classList.remove("is-focused");
      cfg.validator(cfg.input, cfg.error);
    });
  });

  districtSelect.addEventListener("change", () => {
    validateDistrict(districtSelect, districtError);
  });

  visitRadios.forEach(radio => {
    radio.addEventListener("change", () => {
      validateVisitType(visitRadios, visitGroup, visitTypeError);
    });
  });

  consentCheckbox.addEventListener("change", () => {
    validateConsent(consentCheckbox, consentGroup, consentError);
  });

  form.addEventListener("submit", e => {
    e.preventDefault();

    const checks = [
      validateFullName(fullNameInput, fullNameError),
      validateEmail(emailInput, emailError),
      validatePhone(phoneInput, phoneError),
      validateAge(ageInput, ageError),
      validateDistrict(districtSelect, districtError),
      validateVisitType(visitRadios, visitGroup, visitTypeError),
      validateConsent(consentCheckbox, consentGroup, consentError)
    ];

    const allValid = checks.every(passed => passed === true);

    if (!allValid) {
      banner.className = "form-banner show-error";
      banner.textContent = "Please fix the highlighted fields before continuing.";
      summarySection.hidden = true;
      form.querySelector(".input-error")?.focus();
      return;
    }

    let chosenVisit = "";
    visitRadios.forEach(radio => {
      if (radio.checked) {
        chosenVisit = radio.value;
      }
    });

    banner.className = "form-banner show-success";
    banner.textContent = "All fields are valid! Your visit summary is ready below.";

    summaryOutput.textContent = "";
    const summaryList = document.createElement("ul");
    summaryList.className = "summary-list";

    const entries = [
      "Patient Name: " + fullNameInput.value.trim(),
      "Email: " + emailInput.value.trim(),
      "Mobile Phone: " + phoneInput.value.trim(),
      "Age: " + ageInput.value.trim() + " years",
      "District: " + districtSelect.value,
      "Visit Type: " + chosenVisit,
      "Question / Note: " + (notesInput.value.trim() || "None entered")
    ];

    entries.forEach(line => {
      const li = document.createElement("li");
      li.textContent = line;
      summaryList.appendChild(li);
    });

    summaryOutput.appendChild(summaryList);
    summarySection.hidden = false;
    summarySection.scrollIntoView();
  });

  form.querySelector("[type=submit]").disabled = false;
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      form.querySelectorAll(".error-msg").forEach(el => {
        el.textContent = "";
      });
      form.querySelectorAll(".input-error, .input-valid, .is-focused").forEach(el => {
        el.classList.remove("input-error", "input-valid", "is-focused");
      });
      visitGroup.classList.remove("has-error");
      consentGroup.classList.remove("has-error");
      banner.className = "form-banner";
      banner.textContent = "";
      summarySection.hidden = true;
      summaryOutput.replaceChildren();
    });
  }
});

// Only the sample question is passed via a URL fragment, never the visit fields.
const suggestion = new URLSearchParams(location.hash.slice(1)).get('question');
if (suggestion) {
  const notes = document.getElementById('notes');
  notes.value = suggestion.slice(0,800);
  notes.dir = 'auto';
  history.replaceState(null,'',location.pathname);
}
