const STORAGE_KEYS = {
  students: "controlAsistencias_students",
  attendance: "controlAsistencias_attendance"
};

// Estado principal de la aplicación cargado desde localStorage.
const state = {
  students: loadFromStorage(STORAGE_KEYS.students, []),
  attendance: loadFromStorage(STORAGE_KEYS.attendance, [])
};

const screens = document.querySelectorAll(".screen");
const navButtons = document.querySelectorAll("[data-target]");
const studentForm = document.getElementById("studentForm");
const studentSearch = document.getElementById("studentSearch");
const groupFilter = document.getElementById("groupFilter");
const clearReportsBtn = document.getElementById("clearReportsBtn");
const toast = document.getElementById("toast");

function loadFromStorage(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch (error) {
    return fallback;
  }
}

// Funciones de persistencia local: no se usa backend ni base de datos externa.
function saveStudents() {
  localStorage.setItem(STORAGE_KEYS.students, JSON.stringify(state.students));
}

function saveAttendance() {
  localStorage.setItem(STORAGE_KEYS.attendance, JSON.stringify(state.attendance));
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");

  window.clearTimeout(showToast.timeout);
  showToast.timeout = window.setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function formatDate(dateValue) {
  const [year, month, day] = dateValue.split("-");
  return `${day}/${month}/${year}`;
}

function normalizeText(text) {
  return text.trim().replace(/\s+/g, " ");
}

// Cambia de sección manteniendo activa la navegación inferior.
function setScreen(targetId) {
  screens.forEach((screen) => {
    screen.classList.toggle("active", screen.id === targetId);
  });

  document.querySelectorAll(".nav-button").forEach((button) => {
    button.classList.toggle("active", button.dataset.target === targetId);
  });

  window.scrollTo({ top: 0, behavior: "smooth" });
}

// Actualiza los indicadores de la pantalla de inicio.
function updateHomeSummary() {
  const groups = new Set(state.students.map((student) => student.group));

  document.getElementById("totalStudents").textContent = state.students.length;
  document.getElementById("totalGroups").textContent = groups.size;
  document.getElementById("totalRecords").textContent = state.attendance.length;
}

// Renderiza la lista de alumnos y aplica el buscador.
function renderStudents() {
  const list = document.getElementById("studentList");
  const query = studentSearch.value.trim().toLowerCase();
  const students = state.students.filter((student) => {
    const searchable = `${student.name} ${student.enrollment} ${student.group}`.toLowerCase();
    return searchable.includes(query);
  });

  if (!students.length) {
    list.innerHTML = `<p class="empty-state">No hay alumnos para mostrar.</p>`;
    return;
  }

  list.innerHTML = students.map((student) => `
    <article class="student-card">
      <div class="card-row">
        <div>
          <h3>${student.name}</h3>
          <p class="muted">Matrícula: ${student.enrollment}</p>
        </div>
        <span class="badge">Grupo ${student.group}</span>
      </div>
      <button class="danger-button" type="button" data-delete-student="${student.id}">
        Eliminar alumno
      </button>
    </article>
  `).join("");
}

// Llena el selector con los grupos existentes.
function renderGroupFilter() {
  const groups = [...new Set(state.students.map((student) => student.group))].sort();

  if (!groups.length) {
    groupFilter.innerHTML = `<option value="">Sin grupos registrados</option>`;
    return;
  }

  groupFilter.innerHTML = groups.map((group) => (
    `<option value="${group}">Grupo ${group}</option>`
  )).join("");
}

function getTodayRecord(studentId) {
  const date = todayISO();
  return state.attendance.find((record) => (
    record.studentId === studentId && record.date === date
  ));
}

// Muestra alumnos del grupo seleccionado y marca si ya tienen asistencia de hoy.
function renderAttendance() {
  const list = document.getElementById("attendanceList");
  document.getElementById("attendanceDate").textContent = `Fecha: ${formatDate(todayISO())}`;

  const selectedGroup = groupFilter.value;
  const students = state.students.filter((student) => student.group === selectedGroup);

  if (!state.students.length) {
    list.innerHTML = `<p class="empty-state">Primero registra alumnos para tomar asistencia.</p>`;
    return;
  }

  if (!students.length) {
    list.innerHTML = `<p class="empty-state">Selecciona un grupo con alumnos registrados.</p>`;
    return;
  }

  list.innerHTML = students.map((student) => {
    const record = getTodayRecord(student.id);
    const status = record ? record.status : "";

    return `
      <article class="student-card">
        <div class="card-row">
          <div>
            <h3>${student.name}</h3>
            <p class="muted">Matrícula: ${student.enrollment}</p>
          </div>
          <span class="badge">${status || "Pendiente"}</span>
        </div>
        <div class="status-actions">
          <button class="status-button present ${status === "Presente" ? "saved" : ""}" type="button" data-attendance="${student.id}" data-status="Presente">
            Presente
          </button>
          <button class="status-button absent ${status === "Falta" ? "saved" : ""}" type="button" data-attendance="${student.id}" data-status="Falta">
            Falta
          </button>
          <button class="status-button late ${status === "Retardo" ? "saved" : ""}" type="button" data-attendance="${student.id}" data-status="Retardo">
            Retardo
          </button>
        </div>
      </article>
    `;
  }).join("");
}

// Calcula totales y porcentaje de asistencia por alumno.
function getStudentStats(studentId) {
  const records = state.attendance.filter((record) => record.studentId === studentId);
  const present = records.filter((record) => record.status === "Presente").length;
  const absent = records.filter((record) => record.status === "Falta").length;
  const late = records.filter((record) => record.status === "Retardo").length;
  const attendanceBase = present + absent + late;
  const percentage = attendanceBase ? Math.round(((present + late) / attendanceBase) * 100) : 0;

  return { records, present, absent, late, percentage };
}

// Construye el historial general de asistencias.
function renderReports() {
  const list = document.getElementById("reportList");
  const present = state.attendance.filter((record) => record.status === "Presente").length;
  const absent = state.attendance.filter((record) => record.status === "Falta").length;
  const late = state.attendance.filter((record) => record.status === "Retardo").length;

  document.getElementById("presentCount").textContent = present;
  document.getElementById("absentCount").textContent = absent;
  document.getElementById("lateCount").textContent = late;

  if (!state.attendance.length) {
    list.innerHTML = `<p class="empty-state">Aún no hay asistencias registradas.</p>`;
    return;
  }

  list.innerHTML = state.students.map((student) => {
    const stats = getStudentStats(student.id);
    const history = stats.records
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((record) => `${formatDate(record.date)}: ${record.status}`)
      .join("<br>");

    return `
      <article class="report-card">
        <div class="card-row">
          <div>
            <h3>${student.name}</h3>
            <p class="muted">Grupo ${student.group} · Matrícula ${student.enrollment}</p>
          </div>
          <span class="badge">${stats.percentage}%</span>
        </div>
        <div class="report-details">
          <span>${stats.present} presentes</span>
          <span>${stats.absent} faltas</span>
          <span>${stats.late} retardos</span>
        </div>
        <p class="muted">${history || "Sin registros"}</p>
      </article>
    `;
  }).join("");
}

// Redibuja todas las partes dependientes del estado.
function renderAll() {
  updateHomeSummary();
  renderStudents();
  renderGroupFilter();
  renderAttendance();
  renderReports();
}

// Valida y guarda un alumno nuevo.
function addStudent(event) {
  event.preventDefault();

  const name = normalizeText(document.getElementById("studentName").value);
  const enrollment = normalizeText(document.getElementById("studentId").value);
  const group = normalizeText(document.getElementById("studentGroup").value).toUpperCase();

  if (!name || !enrollment || !group) {
    alert("Completa nombre, matrícula y grupo antes de guardar.");
    return;
  }

  const duplicatedEnrollment = state.students.some((student) => (
    student.enrollment.toLowerCase() === enrollment.toLowerCase()
  ));

  if (duplicatedEnrollment) {
    alert("Ya existe un alumno con esa matrícula.");
    return;
  }

  state.students.push({
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    name,
    enrollment,
    group
  });

  saveStudents();
  studentForm.reset();
  renderAll();
  showToast("Alumno guardado correctamente.");
}

// Elimina alumno y sus asistencias relacionadas.
function deleteStudent(studentId) {
  const student = state.students.find((item) => item.id === studentId);
  if (!student) return;

  const confirmed = confirm(`¿Eliminar a ${student.name}? También se borrarán sus asistencias.`);
  if (!confirmed) return;

  state.students = state.students.filter((item) => item.id !== studentId);
  state.attendance = state.attendance.filter((record) => record.studentId !== studentId);
  saveStudents();
  saveAttendance();
  renderAll();
  showToast("Alumno eliminado.");
}

// Guarda o actualiza la asistencia del día actual.
function saveAttendanceStatus(studentId, status) {
  const student = state.students.find((item) => item.id === studentId);
  if (!student) return;

  const date = todayISO();
  const existingRecord = state.attendance.find((record) => (
    record.studentId === studentId && record.date === date
  ));

  if (existingRecord) {
    existingRecord.status = status;
  } else {
    state.attendance.push({
      id: crypto.randomUUID ? crypto.randomUUID() : `${studentId}-${date}`,
      studentId,
      studentName: student.name,
      group: student.group,
      enrollment: student.enrollment,
      status,
      date
    });
  }

  saveAttendance();
  renderAll();
  showToast(`Asistencia guardada: ${student.name} - ${status}.`);
}

// Borra únicamente el historial de asistencias; conserva los alumnos.
function clearReports() {
  if (!state.attendance.length) {
    alert("No hay reportes para limpiar.");
    return;
  }

  const confirmed = confirm("¿Limpiar todo el historial de asistencias?");
  if (!confirmed) return;

  state.attendance = [];
  saveAttendance();
  renderAll();
  showToast("Reportes limpiados.");
}

navButtons.forEach((button) => {
  button.addEventListener("click", () => setScreen(button.dataset.target));
});

studentForm.addEventListener("submit", addStudent);
studentSearch.addEventListener("input", renderStudents);
groupFilter.addEventListener("change", renderAttendance);
clearReportsBtn.addEventListener("click", clearReports);

document.addEventListener("click", (event) => {
  const deleteButton = event.target.closest("[data-delete-student]");
  const attendanceButton = event.target.closest("[data-attendance]");
  const actionCard = event.target.closest(".action-card");

  if (deleteButton) {
    deleteStudent(deleteButton.dataset.deleteStudent);
  }

  if (attendanceButton) {
    saveAttendanceStatus(attendanceButton.dataset.attendance, attendanceButton.dataset.status);
  }

  if (actionCard) {
    setScreen(actionCard.dataset.target);
  }
});

renderAll();
