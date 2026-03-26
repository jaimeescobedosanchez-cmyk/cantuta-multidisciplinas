import React, { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { Trash2, UserPlus, Wallet, Receipt, AlertTriangle, Users, Search, CalendarClock, CircleDollarSign, ShieldAlert, RefreshCw, Filter, History, Pencil, Download, FileSpreadsheet, Save, X, Cloud, Loader2, Phone, MessageCircle, BookOpenCheck, ChevronDown, ChevronUp } from 'lucide-react';

const SUPABASE_URL = 'https://nyvhtcvalgkvjfajzcmw.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_wo_aVEpoMOnrcruboCXPZQ_lFkYTsvz';
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const MONTHLY_FEE = {
  voley: 150,
  basket: 150,
  ambas: 250,
};

const ALERT_DAYS = 5;

const initialData = {
  students: [],
  periods: [],
  payments: [],
  expenses: [],
};

function money(value) {
  return `S/ ${Number(value || 0).toFixed(2)}`;
}

function getTodayString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function todayMonthKey() {
  return getTodayString().slice(0, 7);
}

function addOneMonth(dateString) {
  const date = new Date(`${dateString}T00:00:00`);
  const originalDay = date.getDate();
  date.setMonth(date.getMonth() + 1);
  if (date.getDate() < originalDay) date.setDate(0);
  return date.toISOString().slice(0, 10);
}

function daysUntil(dateString) {
  const today = new Date(`${getTodayString()}T00:00:00`);
  const due = new Date(`${dateString}T00:00:00`);
  const diff = due.getTime() - today.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

function formatDiscipline(value) {
  if (value === 'voley') return 'Vóley';
  if (value === 'basket') return 'Basket';
  return 'Ambas disciplinas';
}

function formatPaymentType(value) {
  return value === 'matricula' ? 'Matrícula' : 'Pensión';
}

function formatPeriodLabel(period) {
  return `${period.startDate} al ${period.dueDate}`;
}

function getWhatsappLink(phone) {
  const clean = String(phone || '').replace(/\D/g, '');
  return clean ? `https://wa.me/${clean}` : '';
}

function getDueStatus(period, studentStatus) {
  if (studentStatus === 'baja') return 'baja';
  const days = daysUntil(period.dueDate);
  if (days < 0) return 'vencido';
  if (days <= ALERT_DAYS) return 'por vencer';
  return 'vigente';
}

function getPaymentStatus(period, totalPaid, studentStatus) {
  if (studentStatus === 'baja') return 'baja';
  const fee = Number(period.monthlyFee || 0);
  if (totalPaid <= 0) return 'sin pago';
  if (totalPaid >= fee) return 'pagado';
  return 'pago parcial';
}

function getDebtUrgency(student) {
  if (student.dueStatus === 'vencido' && Math.abs(student.dueInDays) >= 15) return 'muy atrasado';
  if (student.dueStatus === 'vencido' || student.paymentStatus === 'sin pago') return 'atrasado';
  if (student.paymentStatus === 'pago parcial') return 'pendiente';
  if (student.dueStatus === 'por vencer') return 'por vencer';
  return 'normal';
}
function getUrgencyLabel(student) {
  if (student.status !== 'activo') return 'Inactivo';
  if (student.dueStatus === 'vencido') return 'Urgente';
  if (student.paymentStatus === 'sin pago' || student.paymentStatus === 'pago parcial') return 'Pendiente';
  if (student.dueStatus === 'por vencer') return 'Próximo a vencer';
  return 'Al día';
}
function urgencyClasses(urgency) {
  const map = {
    'muy atrasado': 'border-red-300 bg-red-50 text-red-800',
    atrasado: 'border-rose-300 bg-rose-50 text-rose-800',
    pendiente: 'border-orange-300 bg-orange-50 text-orange-800',
    'por vencer': 'border-amber-300 bg-amber-50 text-amber-800',
    normal: 'border-blue-200 bg-blue-50 text-blue-800',
  };
  return map[urgency] || map.normal;
}

function badgeClasses(type, value) {
  const map = {
    due: {
      vigente: 'bg-blue-100 text-blue-700 border-blue-200',
      'por vencer': 'bg-amber-100 text-amber-700 border-amber-200',
      vencido: 'bg-red-100 text-red-700 border-red-200',
      baja: 'bg-slate-200 text-slate-600 border-slate-300',
    },
    payment: {
      pagado: 'bg-emerald-100 text-emerald-700 border-emerald-200',
      'pago parcial': 'bg-orange-100 text-orange-700 border-orange-200',
      'sin pago': 'bg-rose-100 text-rose-700 border-rose-200',
      baja: 'bg-slate-200 text-slate-600 border-slate-300',
    },
    active: {
      activo: 'bg-blue-600 text-white border-blue-600',
      baja: 'bg-slate-200 text-slate-600 border-slate-300',
    },
  };
  return map[type][value] || 'bg-slate-100 text-slate-700 border-slate-200';
}

function downloadCsv(filename, rows) {
  const csvContent = rows
    .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function App() {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [activeTab, setActiveTab] = useState('alumnos');
  const [dashboardView, setDashboardView] = useState('');
  const [search, setSearch] = useState('');
  const [disciplineFilter, setDisciplineFilter] = useState('todas');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [onlyCurrentMonthDebt, setOnlyCurrentMonthDebt] = useState(false);

  const [studentForm, setStudentForm] = useState({
    fullName: '',
    phone: '',
    discipline: 'voley',
    startDate: '',
    dueDate: '',
    monthlyFee: 150,
    status: 'activo',
    note: '',
  });

  const [paymentForm, setPaymentForm] = useState({
    studentId: '',
    periodId: '',
    date: getTodayString(),
    amount: '',
    method: 'efectivo',
    paymentType: 'pension',
    note: '',
  });

  const [expenseForm, setExpenseForm] = useState({
    date: getTodayString(),
    concept: '',
    amount: '',
    category: 'operativo',
    note: '',
  });

  const [editingStudentId, setEditingStudentId] = useState('');
  const [editingStudentForm, setEditingStudentForm] = useState({
    fullName: '',
    phone: '',
    discipline: 'voley',
    monthlyFee: 150,
    status: 'activo',
    note: '',
  });

  const [editingPeriodId, setEditingPeriodId] = useState('');
  const [editingPeriodForm, setEditingPeriodForm] = useState({
    startDate: '',
    dueDate: '',
    monthlyFee: 150,
  });

  const [editingPaymentId, setEditingPaymentId] = useState('');
  const [expandedPeriods, setExpandedPeriods] = useState({});
  const [expandedStudents, setExpandedStudents] = useState({});
  const [editingPaymentForm, setEditingPaymentForm] = useState({
    date: '',
    amount: '',
    method: 'efectivo',
    paymentType: 'pension',
    note: '',
  });

  useEffect(() => {
    void loadAll();
  }, []);

  useEffect(() => {
    if (!errorMessage && !successMessage) return;
    const timer = setTimeout(() => {
      setErrorMessage('');
      setSuccessMessage('');
    }, 3500);
    return () => clearTimeout(timer);
  }, [errorMessage, successMessage]);

  async function loadAll() {
    setLoading(true);
    setErrorMessage('');
    try {
      const [studentsRes, periodsRes, paymentsRes, expensesRes] = await Promise.all([
        supabase.from('students').select('*').order('created_at', { ascending: false }),
        supabase.from('periods').select('*').order('created_at', { ascending: false }),
        supabase.from('payments').select('*').order('created_at', { ascending: false }),
        supabase.from('expenses').select('*').order('created_at', { ascending: false }),
      ]);

      if (studentsRes.error) throw studentsRes.error;
      if (periodsRes.error) throw periodsRes.error;
      if (paymentsRes.error) throw paymentsRes.error;
      if (expensesRes.error) throw expensesRes.error;

      setData({
        students: (studentsRes.data || []).map((s) => ({
          id: s.id,
          fullName: s.full_name,
          phone: s.phone || '',
          discipline: s.discipline,
          monthlyFee: Number(s.monthly_fee),
          status: s.status,
          note: s.note || '',
          createdAt: s.created_at,
        })),
        periods: (periodsRes.data || []).map((p) => ({
          id: p.id,
          studentId: p.student_id,
          startDate: p.start_date,
          dueDate: p.due_date,
          monthlyFee: Number(p.monthly_fee),
          discipline: p.discipline,
          isCurrent: p.is_current,
          createdAt: p.created_at,
        })),
        payments: (paymentsRes.data || []).map((p) => ({
          id: p.id,
          studentId: p.student_id,
          periodId: p.period_id,
          date: p.date,
          amount: Number(p.amount),
          method: p.method,
          paymentType: p.payment_type || 'pension',
          note: p.note || '',
          createdAt: p.created_at,
        })),
        expenses: (expensesRes.data || []).map((e) => ({
          id: e.id,
          date: e.date,
          concept: e.concept,
          amount: Number(e.amount),
          category: e.category,
          note: e.note || '',
          createdAt: e.created_at,
        })),
      });
    } catch (error) {
      setErrorMessage(error.message || 'No se pudo cargar la información desde Supabase.');
    } finally {
      setLoading(false);
    }
  }

  async function runSave(action, successText) {
    setSaving(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      await action();
      await loadAll();
      setSuccessMessage(successText);
    } catch (error) {
      setErrorMessage(error.message || 'Ocurrió un error al guardar.');
    } finally {
      setSaving(false);
    }
  }

  const studentsWithSummary = useMemo(() => {
    return data.students.map((student) => {
      const studentPeriods = data.periods
        .filter((p) => p.studentId === student.id)
        .sort((a, b) => new Date(b.startDate) - new Date(a.startDate));

      const today = getTodayString();
      const periodCoveringToday = studentPeriods.find((p) => p.startDate <= today && p.dueDate >= today);
      const latestPastPeriod = studentPeriods.find((p) => p.startDate <= today);
      const nearestFuturePeriod = [...studentPeriods].sort((a, b) => new Date(a.startDate) - new Date(b.startDate)).find((p) => p.startDate > today);
      const flaggedCurrentPeriod = studentPeriods.find((p) => p.isCurrent) || null;
      const currentPeriod = periodCoveringToday || latestPastPeriod || flaggedCurrentPeriod || nearestFuturePeriod || null;

      if (!currentPeriod) {
        return {
          ...student,
          periods: studentPeriods.map((period) => {
            const payments = data.payments.filter((p) => p.periodId === period.id);
            const pensionPayments = payments.filter((p) => (p.paymentType || 'pension') === 'pension');
            const paid = pensionPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
            const debtPeriod = Math.max(Number(period.monthlyFee || 0) - paid, 0);
            return {
              ...period,
              payments,
              totalPaid: paid,
              debt: debtPeriod,
              dueStatus: getDueStatus(period, student.status),
              paymentStatus: getPaymentStatus(period, paid, student.status),
            };
          }),
          currentPeriod: null,
          totalPaid: 0,
          debt: 0,
          dueStatus: 'vigente',
          paymentStatus: 'sin pago',
          dueInDays: 0,
          isMoroso: false,
          currentMonthDebt: false,
        };
      }

      const currentPensionPayments = data.payments.filter(
        (p) => p.studentId === student.id && p.periodId === currentPeriod.id && (p.paymentType || 'pension') === 'pension'
      );
      const totalPaid = currentPensionPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
      const debt = Math.max(Number(currentPeriod.monthlyFee || 0) - totalPaid, 0);
      const dueStatus = getDueStatus(currentPeriod, student.status);
      const paymentStatus = getPaymentStatus(currentPeriod, totalPaid, student.status);
      const dueInDays = daysUntil(currentPeriod.dueDate);

      const periods = studentPeriods.map((period) => {
        const payments = data.payments.filter((p) => p.periodId === period.id);
        const pensionPayments = payments.filter((p) => (p.paymentType || 'pension') === 'pension');
        const paid = pensionPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
        const debtPeriod = Math.max(Number(period.monthlyFee || 0) - paid, 0);
        return {
          ...period,
          payments,
          totalPaid: paid,
          debt: debtPeriod,
          dueStatus: getDueStatus(period, student.status),
          paymentStatus: getPaymentStatus(period, paid, student.status),
        };
      });

      const currentMonthDebt = currentPeriod.startDate.slice(0, 7) === todayMonthKey() && debt > 0 && student.status === 'activo';

      return {
        ...student,
        periods,
        currentPeriod,
        totalPaid,
        debt,
        dueStatus,
        paymentStatus,
        dueInDays,
        isMoroso: student.status === 'activo' && (dueStatus === 'vencido' || paymentStatus === 'sin pago' || paymentStatus === 'pago parcial'),
        currentMonthDebt,
      };
    });
  }, [data]);

  const filteredStudents = studentsWithSummary
  .filter((student) => {
    const matchesSearch =
      student.fullName.toLowerCase().includes(search.toLowerCase()) || String(student.phone || '').includes(search);
    const matchesDiscipline = disciplineFilter === 'todas' ? true : student.discipline === disciplineFilter;
    const matchesStatus =
      statusFilter === 'todos'
        ? true
        : statusFilter === 'morosos'
          ? student.isMoroso
          : statusFilter === 'por_vencer'
            ? student.dueStatus === 'por vencer'
            : statusFilter === 'vigentes'
              ? student.dueStatus === 'vigente' && student.paymentStatus === 'pagado'
              : statusFilter === 'baja'
                ? student.status === 'baja'
                : statusFilter === 'activos'
                  ? student.status === 'activo'
                  : true;
    const matchesCurrentMonth = onlyCurrentMonthDebt ? student.currentMonthDebt : true;
    const matchesDashboard =
      dashboardView === ''
        ? true
        : dashboardView === 'por_vencer'
          ? student.status === 'activo' && student.dueStatus === 'por vencer'
          : dashboardView === 'pago_parcial'
            ? student.status === 'activo' && student.paymentStatus === 'pago parcial'
            : dashboardView === 'sin_pago'
              ? student.status === 'activo' && student.paymentStatus === 'sin pago'
              : dashboardView === 'morosos'
                ? student.isMoroso
                : true;

    return matchesSearch && matchesDiscipline && matchesStatus && matchesCurrentMonth && matchesDashboard;
  })
  .sort((a, b) => {
    const getPriority = (student) => {
      if (student.status !== 'activo') return 5;
      if (student.dueStatus === 'vencido') return 1;
      if (student.paymentStatus === 'sin pago' || student.paymentStatus === 'pago parcial') return 2;
      if (student.dueStatus === 'por vencer') return 3;
      return 4;
    };

    const priorityDiff = getPriority(a) - getPriority(b);
    if (priorityDiff !== 0) return priorityDiff;

    const aDays = typeof a.dueInDays === 'number' ? a.dueInDays : 9999;
    const bDays = typeof b.dueInDays === 'number' ? b.dueInDays : 9999;

    return aDays - bDays;
  });

  const activeStudents = studentsWithSummary.filter((s) => s.status === 'activo');
  const voleyCount = activeStudents.filter((s) => s.discipline === 'voley').length;
  const basketCount = activeStudents.filter((s) => s.discipline === 'basket').length;
  const ambasCount = activeStudents.filter((s) => s.discipline === 'ambas').length;
  const incomeTotal = data.payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const expenseTotal = data.expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const cashBalance = incomeTotal - expenseTotal;
  const totalDebt = activeStudents.reduce((sum, s) => sum + s.debt, 0);
  const nearDueCount = activeStudents.filter((s) => s.dueStatus === 'por vencer').length;
  const overdueCount = activeStudents.filter((s) => s.dueStatus === 'vencido').length;
  const partialPaymentCount = activeStudents.filter((s) => s.paymentStatus === 'pago parcial').length;
  const unpaidCount = activeStudents.filter((s) => s.paymentStatus === 'sin pago').length;
  const morosos = activeStudents.filter((s) => s.isMoroso);

  const selectableStudents = studentsWithSummary.filter((s) => s.currentPeriod);
  const selectedStudent = studentsWithSummary.find((s) => s.id === paymentForm.studentId);
  const selectedStudentFee = Number(selectedStudent?.currentPeriod?.monthlyFee || 0);
  const selectedStudentPaid = Number(selectedStudent?.totalPaid || 0);
  const selectedStudentDebt = Number(selectedStudent?.debt || 0);

  useEffect(() => {
    if (selectedStudent?.currentPeriod?.id) {
      setPaymentForm((prev) => ({ ...prev, periodId: selectedStudent.currentPeriod.id }));
    }
  }, [selectedStudent]);

  function handleDisciplineChange(value) {
    setStudentForm((prev) => ({
      ...prev,
      discipline: value,
      monthlyFee: MONTHLY_FEE[value],
    }));
  }

  function resetStudentForm() {
    setStudentForm({
      fullName: '',
      phone: '',
      discipline: 'voley',
      startDate: '',
      dueDate: '',
      monthlyFee: 150,
      status: 'activo',
      note: '',
    });
  }

  function resetPaymentForm(keepStudent = true) {
    setPaymentForm((prev) => ({
      studentId: keepStudent ? prev.studentId : '',
      periodId: keepStudent ? prev.periodId : '',
      date: getTodayString(),
      amount: '',
      method: 'efectivo',
      paymentType: 'pension',
      note: '',
    }));
  }

  function addStudent() {
    if (!studentForm.fullName || !studentForm.startDate || !studentForm.dueDate) {
      setErrorMessage('Completa nombre, fecha de inicio y fecha de vencimiento.');
      return;
    }

    runSave(async () => {
      const { data: newStudent, error: studentError } = await supabase
        .from('students')
        .insert({
          full_name: studentForm.fullName,
          phone: studentForm.phone || '',
          discipline: studentForm.discipline,
          monthly_fee: Number(studentForm.monthlyFee),
          status: studentForm.status,
          note: studentForm.note || '',
        })
        .select()
        .single();
      if (studentError) throw studentError;

      const { error: periodError } = await supabase.from('periods').insert({
        student_id: newStudent.id,
        start_date: studentForm.startDate,
        due_date: studentForm.dueDate,
        monthly_fee: Number(studentForm.monthlyFee),
        discipline: studentForm.discipline,
        is_current: true,
      });
      if (periodError) throw periodError;

      resetStudentForm();
    }, 'Alumno guardado en la nube.');
  }

  function addPayment() {
    if (!paymentForm.studentId) {
      setErrorMessage('Selecciona un alumno antes de guardar el pago.');
      return;
    }
    if (!paymentForm.date) {
      setErrorMessage('Ingresa la fecha del pago.');
      return;
    }
    if (!paymentForm.amount) {
      setErrorMessage('Ingresa el monto del pago.');
      return;
    }

    const selected = studentsWithSummary.find((s) => s.id === paymentForm.studentId);
    const resolvedPeriodId = paymentForm.periodId || selected?.currentPeriod?.id || '';

    if (!resolvedPeriodId) {
      setErrorMessage('No se encontró el periodo actual del alumno.');
      return;
    }

    const amount = Number(paymentForm.amount);
    if (Number.isNaN(amount) || amount <= 0) {
      setErrorMessage('El monto del pago debe ser mayor a 0.');
      return;
    }

    runSave(async () => {
      const { error } = await supabase.from('payments').insert({
        student_id: paymentForm.studentId,
        period_id: resolvedPeriodId,
        date: paymentForm.date,
        amount,
        method: paymentForm.method,
        payment_type: paymentForm.paymentType,
        note: paymentForm.note || '',
      });
      if (error) throw error;
      setPaymentForm((prev) => ({
        ...prev,
        periodId: resolvedPeriodId,
        date: getTodayString(),
        amount: '',
        method: 'efectivo',
        paymentType: 'pension',
        note: '',
      }));
    }, 'Pago guardado en la nube.');
  }

  function addExpense() {
    if (!expenseForm.date || !expenseForm.concept || !expenseForm.amount) {
      setErrorMessage('Completa fecha, concepto y monto del gasto.');
      return;
    }

    runSave(async () => {
      const { error } = await supabase.from('expenses').insert({
        date: expenseForm.date,
        concept: expenseForm.concept,
        amount: Number(expenseForm.amount),
        category: expenseForm.category,
        note: expenseForm.note || '',
      });
      if (error) throw error;
      setExpenseForm({
        date: getTodayString(),
        concept: '',
        amount: '',
        category: 'operativo',
        note: '',
      });
    }, 'Gasto guardado en la nube.');
  }

  function setStudentStatus(studentId, status) {
    runSave(async () => {
      const { error } = await supabase.from('students').update({ status }).eq('id', studentId);
      if (error) throw error;
    }, status === 'baja' ? 'Alumno dado de baja.' : 'Alumno reactivado.');
  }

  function renewStudent(studentId) {
    const studentSummary = studentsWithSummary.find((s) => s.id === studentId);
    const student = data.students.find((s) => s.id === studentId);
    const currentPeriod = studentSummary?.currentPeriod || data.periods.find((p) => p.studentId === studentId && p.isCurrent);

    if (!student) return setErrorMessage('No se encontró el alumno para renovar la pensión.');
    if (!currentPeriod) return setErrorMessage('Este alumno no tiene un periodo actual.');

    const newStartDate = currentPeriod.dueDate;
    const newDueDate = addOneMonth(currentPeriod.dueDate);

    runSave(async () => {
      const { error: closeError } = await supabase
        .from('periods')
        .update({ is_current: false })
        .eq('student_id', studentId);
      if (closeError) throw closeError;

      const { error: insertError } = await supabase.from('periods').insert({
        student_id: studentId,
        start_date: newStartDate,
        due_date: newDueDate,
        monthly_fee: Number(currentPeriod.monthlyFee),
        discipline: student.discipline,
        is_current: true,
      });
      if (insertError) throw insertError;
    }, `Nuevo periodo mensual creado. Nuevo vencimiento: ${newDueDate}`);
  }

  function startEditStudent(student) {
    setEditingStudentId(student.id);
    setEditingStudentForm({
      fullName: student.fullName,
      phone: student.phone || '',
      discipline: student.discipline,
      monthlyFee: student.monthlyFee,
      status: student.status,
      note: student.note || '',
    });
  }

  function saveEditStudent(studentId) {
    runSave(async () => {
      const { error: studentError } = await supabase
        .from('students')
        .update({
          full_name: editingStudentForm.fullName,
          phone: editingStudentForm.phone || '',
          discipline: editingStudentForm.discipline,
          monthly_fee: Number(editingStudentForm.monthlyFee),
          status: editingStudentForm.status,
          note: editingStudentForm.note || '',
        })
        .eq('id', studentId);
      if (studentError) throw studentError;

      const { error: periodError } = await supabase
        .from('periods')
        .update({
          discipline: editingStudentForm.discipline,
          monthly_fee: Number(editingStudentForm.monthlyFee),
        })
        .eq('student_id', studentId)
        .eq('is_current', true);
      if (periodError) throw periodError;

      setEditingStudentId('');
    }, 'Alumno actualizado en la nube.');
  }

  function startEditPeriod(period) {
    setEditingPeriodId(period.id);
    setEditingPeriodForm({
      startDate: period.startDate,
      dueDate: period.dueDate,
      monthlyFee: period.monthlyFee,
    });
  }

  function saveEditPeriod(periodId) {
    runSave(async () => {
      const { error } = await supabase
        .from('periods')
        .update({
          start_date: editingPeriodForm.startDate,
          due_date: editingPeriodForm.dueDate,
          monthly_fee: Number(editingPeriodForm.monthlyFee),
        })
        .eq('id', periodId);
      if (error) throw error;
      setEditingPeriodId('');
    }, 'Periodo actualizado en la nube.');
  }

  function startEditPayment(payment) {
    setEditingPaymentId(payment.id);
    setEditingPaymentForm({
      date: payment.date,
      amount: String(payment.amount),
      method: payment.method,
      paymentType: payment.paymentType || 'pension',
      note: payment.note || '',
    });
  }

  function saveEditPayment(paymentId) {
    runSave(async () => {
      const amount = Number(editingPaymentForm.amount);
      if (Number.isNaN(amount) || amount <= 0) throw new Error('El monto del pago debe ser mayor a 0.');

      const { error } = await supabase
        .from('payments')
        .update({
          date: editingPaymentForm.date,
          amount,
          method: editingPaymentForm.method,
          payment_type: editingPaymentForm.paymentType,
          note: editingPaymentForm.note || '',
        })
        .eq('id', paymentId);
      if (error) throw error;
      setEditingPaymentId('');
    }, 'Pago actualizado en la nube.');
  }

  function removePayment(id) {
    runSave(async () => {
      const { error } = await supabase.from('payments').delete().eq('id', id);
      if (error) throw error;
    }, 'Pago eliminado de la nube.');
  }

  function undoRenewal(student) {
    const periodsSorted = [...student.periods].sort((a, b) => new Date(b.startDate) - new Date(a.startDate));
    const currentPeriod = periodsSorted.find((p) => p.isCurrent) || periodsSorted[0];
    const previousPeriod = periodsSorted.find((p) => p.id !== currentPeriod?.id);

    if (!currentPeriod) {
      setErrorMessage('No se encontró el periodo actual para deshacer la renovación.');
      return;
    }

    const currentPayments = data.payments.filter((p) => p.periodId === currentPeriod.id);
    if (currentPayments.length > 0) {
      setErrorMessage('No se puede eliminar la renovación porque el periodo actual ya tiene pagos registrados.');
      return;
    }

    if (!previousPeriod) {
      setErrorMessage('No hay un periodo anterior al cual volver.');
      return;
    }

    runSave(async () => {
      const { error: deleteError } = await supabase.from('periods').delete().eq('id', currentPeriod.id);
      if (deleteError) throw deleteError;

      const { error: restoreError } = await supabase.from('periods').update({ is_current: true }).eq('id', previousPeriod.id);
      if (restoreError) throw restoreError;
    }, 'Renovación eliminada. Se restauró el periodo anterior.');
  }

  function removeExpense(id) {
    runSave(async () => {
      const { error } = await supabase.from('expenses').delete().eq('id', id);
      if (error) throw error;
    }, 'Gasto eliminado de la nube.');
  }

  function startQuickPayment(student) {
    if (!student.currentPeriod?.id) {
      setErrorMessage('Este alumno no tiene un periodo activo para registrar pago.');
      return;
    }

    setPaymentForm({
      studentId: student.id,
      periodId: student.currentPeriod.id,
      date: getTodayString(),
      amount: student.debt > 0 ? String(student.debt) : '',
      method: 'efectivo',
      paymentType: 'pension',
      note: student.debt > 0 ? 'Pago desde lista rápida' : '',
    });
    setActiveTab('pagos');
    setSuccessMessage('Alumno listo para cobrar.');
  }

  function togglePeriod(periodId) {
    setExpandedPeriods((prev) => ({ ...prev, [periodId]: !prev[periodId] }));
  }

  function toggleStudent(studentId) {
    setExpandedStudents((prev) => ({ ...prev, [studentId]: !prev[studentId] }));
  }

  function exportMorosos() {
    const rows = [
      ['Alumno', 'Teléfono', 'Disciplina', 'Periodo actual', 'Estado vencimiento', 'Estado pago', 'Pagado', 'Deuda', 'Estado alumno'],
      ...morosos.map((student) => [
        student.fullName,
        student.phone || '',
        formatDiscipline(student.discipline),
        student.currentPeriod ? formatPeriodLabel(student.currentPeriod) : '-',
        student.dueStatus,
        student.paymentStatus,
        Number(student.totalPaid || 0).toFixed(2),
        Number(student.debt || 0).toFixed(2),
        student.status,
      ]),
    ];
    downloadCsv(`morosos_cantuta_${getTodayString()}.csv`, rows);
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-sky-50 to-white p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="overflow-hidden rounded-[28px] border border-blue-100 bg-gradient-to-r from-blue-700 via-blue-600 to-sky-500 p-6 text-white shadow-xl">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.25em] text-blue-100">Sistema de control</p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">Cantuta Multidisciplinas</h1>
              <p className="mt-2 max-w-2xl text-sm text-blue-100 md:text-base">
                Control en la nube con Supabase para alumnos, pagos, periodos, gastos y caja.
              </p>
            </div>
            <div className="rounded-3xl border border-white/20 bg-white/10 px-5 py-4 backdrop-blur-sm">
              <div className="flex items-center gap-2">
                <Cloud className="h-5 w-5" />
                <p className="text-sm text-blue-100">Sincronizado con nube</p>
              </div>
              <p className="mt-1 text-xl font-semibold">Vóley • Basket • Ambas</p>
            </div>
          </div>
        </div>

        {loading ? (
          <Card className="rounded-[24px] border-blue-100 bg-white/95 shadow-sm">
            <CardContent className="flex items-center justify-center gap-3 p-10 text-slate-600">
              <Loader2 className="h-5 w-5 animate-spin" /> Cargando datos desde Supabase...
            </CardContent>
          </Card>
        ) : null}

        {errorMessage ? <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700">{errorMessage}</div> : null}
        {successMessage ? <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-700">{successMessage}</div> : null}

        <div className="grid gap-4 md:grid-cols-4">
  <StatCard
    title="Alumnos activos"
    value={activeStudents.length}
    subtitle="Ver listado resumido"
    icon={<Users className="h-5 w-5" />}
    tone="blue"
    onClick={() => {
      setActiveTab('alumnos');
      setDashboardView('');
    }}
  />
  <StatCard
    title="Caja actual"
    value={money(cashBalance)}
    subtitle="Ingresos menos gastos"
    icon={<Wallet className="h-5 w-5" />}
    tone="sky"
  />
  <StatCard
    title="Deuda pendiente"
    value={money(totalDebt)}
    subtitle="Pendiente por cobrar"
    icon={<CircleDollarSign className="h-5 w-5" />}
    tone="amber"
  />
  <StatCard
    title="Vencidos"
    value={overdueCount}
    subtitle="Periodos ya vencidos"
    icon={<ShieldAlert className="h-5 w-5" />}
    tone="red"
  />
</div>

        <div className="grid gap-4 md:grid-cols-3">
          <SummaryBox label="Alumnos en Vóley" value={voleyCount} tone="blue" />
          <SummaryBox label="Alumnos en Basket" value={basketCount} tone="slate" />
          <SummaryBox label="Alumnos en Ambas" value={ambasCount} tone="emerald" />
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          <MiniAlert title="Por vencer" value={nearDueCount} subtitle={`Dentro de ${ALERT_DAYS} días`} icon={<CalendarClock className="h-4 w-4" />} tone="amber" onClick={() => { setDashboardView('por_vencer'); setActiveTab('alumnos'); }} active={dashboardView === 'por_vencer'} />
          <MiniAlert title="Pago parcial" value={partialPaymentCount} subtitle="Aún deben completar" icon={<AlertTriangle className="h-4 w-4" />} tone="orange" onClick={() => { setDashboardView('pago_parcial'); setActiveTab('alumnos'); }} active={dashboardView === 'pago_parcial'} />
          <MiniAlert title="Sin pago" value={unpaidCount} subtitle="No registran abono" icon={<Receipt className="h-4 w-4" />} tone="rose" onClick={() => { setDashboardView('sin_pago'); setActiveTab('alumnos'); }} active={dashboardView === 'sin_pago'} />
          <MiniAlert title="Morosos" value={morosos.length} subtitle="Cobro pendiente" icon={<Filter className="h-4 w-4" />} tone="slate" onClick={() => { setDashboardView('morosos'); setActiveTab('alumnos'); }} active={dashboardView === 'morosos'} />
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid w-full grid-cols-4 rounded-2xl border border-blue-100 bg-white p-1 shadow-sm">
            <TabsTrigger value="alumnos" className="rounded-xl data-[state=active]:bg-blue-600 data-[state=active]:text-white">Alumnos</TabsTrigger>
            <TabsTrigger value="pagos" className="rounded-xl data-[state=active]:bg-blue-600 data-[state=active]:text-white">Pagos</TabsTrigger>
            <TabsTrigger value="gastos" className="rounded-xl data-[state=active]:bg-blue-600 data-[state=active]:text-white">Gastos</TabsTrigger>
            <TabsTrigger value="caja" className="rounded-xl data-[state=active]:bg-blue-600 data-[state=active]:text-white">Caja</TabsTrigger>
          </TabsList>

          <TabsContent value="alumnos" className="space-y-4">
            <Card className="rounded-[24px] border-blue-100 bg-white/95 shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-blue-900"><UserPlus className="h-5 w-5 text-blue-600" /> Registrar alumno</CardTitle>
              </CardHeader>
              <CardContent>
          <Field label="Disciplina">
  <select
    className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
    value={studentForm.discipline}
    onChange={(e) => handleDisciplineChange(e.target.value)}
  >
    <option value="voley">Vóley</option>
    <option value="basket">Basket</option>
    <option value="ambas">Ambas</option>
  </select>
</Field>      <div className="grid gap-4 md:grid-cols-4">
                  <Field label="Nombre completo"><Input className="border-blue-100 focus-visible:ring-blue-500" value={studentForm.fullName} onChange={(e) => setStudentForm({ ...studentForm, fullName: e.target.value })} /></Field>
                  <Field label="Teléfono / WhatsApp"><Input className="border-blue-100 focus-visible:ring-blue-500" value={studentForm.phone} onChange={(e) => setStudentForm({ ...studentForm, phone: e.target.value })} /></Field>
                  
                  <Field label="Pensión mensual"><Input className="border-blue-100 focus-visible:ring-blue-500" type="number" value={studentForm.monthlyFee} onChange={(e) => setStudentForm({ ...studentForm, monthlyFee: e.target.value })} /></Field>
                  <Field label="Fecha de inicio"><Input className="border-blue-100 focus-visible:ring-blue-500" type="date" value={studentForm.startDate} onChange={(e) => setStudentForm({ ...studentForm, startDate: e.target.value })} /></Field>
                  <Field label="Fecha de vencimiento"><Input className="border-blue-100 focus-visible:ring-blue-500" type="date" value={studentForm.dueDate} onChange={(e) => setStudentForm({ ...studentForm, dueDate: e.target.value })} /></Field>
                  <Field label="Observación"><Input className="border-blue-100 focus-visible:ring-blue-500" value={studentForm.note} onChange={(e) => setStudentForm({ ...studentForm, note: e.target.value })} /></Field>
                </div>
                <Button disabled={saving} onClick={addStudent} className="mt-4 rounded-2xl bg-blue-600 hover:bg-blue-700">Guardar alumno</Button>
              </CardContent>
            </Card>

            <Card className="rounded-[24px] border-blue-100 bg-white/95 shadow-sm">
              <CardHeader>
                <div className="flex flex-col gap-3">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <CardTitle className="text-blue-900">Listado de alumnos</CardTitle>
                    <div className="flex w-full flex-col gap-2 md:w-auto md:flex-row">
                      <div className="relative w-full md:w-80">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-400" />
                        <Input className="border-blue-100 pl-9 focus-visible:ring-blue-500" placeholder="Buscar alumno o teléfono" value={search} onChange={(e) => setSearch(e.target.value)} />
                      </div>
                      <Button onClick={exportMorosos} variant="outline" className="rounded-2xl border-blue-200 text-blue-700 hover:bg-blue-50">
                        <Download className="mr-2 h-4 w-4" /> Exportar morosos
                      </Button>
                    </div>
                  </div>
                  <div className="grid gap-3 md:grid-cols-4">
                    <Field label="Filtrar por disciplina">
  <select
    className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
    value={disciplineFilter}
    onChange={(e) => setDisciplineFilter(e.target.value)}
  >
    <option value="todas">Todas</option>
    <option value="voley">Vóley</option>
    <option value="basket">Basket</option>
    <option value="ambas">Ambas</option>
  </select>
</Field>
                    <Field label="Filtrar por estado">
  <select
    className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
    value={statusFilter}
    onChange={(e) => setStatusFilter(e.target.value)}
  >
    <option value="todos">Todos</option>
    <option value="activos">Activos</option>
    <option value="morosos">Morosos</option>
    <option value="por_vencer">Por vencer</option>
    <option value="vigentes">Vigentes</option>
    <option value="baja">Baja</option>
  </select>
</Field>
                    <div className="flex items-end">
                      <Button variant={onlyCurrentMonthDebt ? 'default' : 'outline'} className={`w-full rounded-2xl ${onlyCurrentMonthDebt ? 'bg-blue-600 hover:bg-blue-700' : 'border-blue-200 text-blue-700 hover:bg-blue-50'}`} onClick={() => setOnlyCurrentMonthDebt((prev) => !prev)}>
                        <FileSpreadsheet className="mr-2 h-4 w-4" /> Solo deuda del mes actual
                      </Button>
                    </div>
                    <div className="flex items-end">
                      <Button variant="outline" className="w-full rounded-2xl border-blue-200 text-blue-700 hover:bg-blue-50" onClick={() => { setDisciplineFilter('todas'); setStatusFilter('todos'); setSearch(''); setOnlyCurrentMonthDebt(false); setDashboardView(''); }}>
                        Limpiar filtros
                      </Button>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {dashboardView ? (
                  <Card className="mb-4 rounded-[24px] border-blue-100 bg-white/95 shadow-sm">
                    <CardHeader>
                      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <CardTitle className="text-blue-900">Lista rápida: {dashboardView === 'por_vencer' ? 'Por vencer' : dashboardView === 'pago_parcial' ? 'Pago parcial' : dashboardView === 'sin_pago' ? 'Sin pago' : 'Morosos'}</CardTitle>
                        <Button variant="outline" className="rounded-2xl border-blue-200 text-blue-700 hover:bg-blue-50" onClick={() => setDashboardView('')}>Cerrar lista</Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {filteredStudents.length === 0 ? (
                          <div className="rounded-2xl border border-dashed border-blue-200 bg-blue-50/60 p-6 text-center text-slate-600">No hay alumnos en esta lista.</div>
                        ) : filteredStudents.map((student) => (
                          <div key={`quick-${student.id}`} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
                            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-semibold text-slate-900">{student.fullName}</p>
                              </div>
                              <div className="flex flex-wrap items-center gap-3 text-sm text-slate-700 md:justify-end">
                                <span className="font-semibold text-orange-700">{money(student.debt)}</span>
                                <span>Vence: {student.currentPeriod?.dueDate || '-'}</span>
                              </div>
                            </div>
                            {(dashboardView === 'sin_pago' || dashboardView === 'pago_parcial' || dashboardView === 'morosos') && student.status === 'activo' ? (
                              <div className="mt-2 flex flex-wrap gap-2">
                                <Button className="rounded-2xl bg-blue-600 hover:bg-blue-700" onClick={() => startQuickPayment(student)}>Registrar pago ahora</Button>
                                <Button variant="outline" className="rounded-2xl border-emerald-200 text-emerald-700 hover:bg-emerald-50" onClick={() => { setPaymentForm((prev) => ({ ...prev, studentId: student.id, periodId: student.currentPeriod?.id || '', amount: String(student.debt || ''), paymentType: 'pension', date: getTodayString(), note: 'Completa saldo' })); setActiveTab('pagos'); }}>
                                  Completar saldo
                                </Button>
                                {dashboardView === 'sin_pago' && student.periods.length > 1 && (student.periods.find((p) => p.id === student.currentPeriod?.id)?.payments || []).length === 0 ? (
                                  <Button variant="outline" className="rounded-2xl border-rose-200 text-rose-700 hover:bg-rose-50" onClick={() => undoRenewal(student)}>
                                    Borrar generado
                                  </Button>
                                ) : null}
                                <Button variant="outline" className="rounded-2xl border-slate-300 text-slate-700 hover:bg-slate-50" onClick={() => setStudentStatus(student.id, 'baja')}>
                                  Dar de baja
                                </Button>
                              </div>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                ) : null}

                <div className="space-y-2">
                  {filteredStudents.map((student) => {
                    const isExpanded = !!expandedStudents[student.id];
                    return (
                      <div key={student.id} className="rounded-2xl border border-blue-100 bg-white shadow-sm">
                        <button
                          type="button"
                          className="flex w-full items-center justify-between gap-3 p-4 text-left"
                          onClick={() => toggleStudent(student.id)}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-3 text-sm font-semibold text-slate-900">
                              <span className="truncate">{student.fullName}</span>
                            </div>
                            <div className="mt-1 flex flex-wrap gap-4 text-sm text-slate-600">
                              <span>{formatDiscipline(student.discipline)}</span>
                              <span>Vence: {student.currentPeriod?.dueDate || '-'}</span>
                              <span>
                                {student.currentPeriod
                                  ? student.dueStatus === 'vencido'
                                    ? `${Math.abs(student.dueInDays)} días vencido`
                                    : `${student.dueInDays} días`
                                  : '-'}
                              </span>
                              {student.paymentStatus === 'pago parcial' || student.paymentStatus === 'sin pago' ? (
                                <span className="font-medium text-orange-700">Pago pendiente: {money(student.debt)}</span>
                              ) : null}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
  <SoftBadge className={
    student.status !== 'activo'
      ? 'bg-slate-100 text-slate-700 border-slate-200'
      : student.dueStatus === 'vencido'
        ? 'bg-red-100 text-red-700 border-red-200'
        : student.paymentStatus === 'sin pago' || student.paymentStatus === 'pago parcial'
          ? 'bg-orange-100 text-orange-700 border-orange-200'
          : student.dueStatus === 'por vencer'
            ? 'bg-amber-100 text-amber-700 border-amber-200'
            : 'bg-emerald-100 text-emerald-700 border-emerald-200'
  }>
    {getUrgencyLabel(student)}
  </SoftBadge>

  <SoftBadge className={badgeClasses('due', student.dueStatus)}>
    {student.dueStatus}
  </SoftBadge>

  {student.paymentStatus === 'pago parcial' || student.paymentStatus === 'sin pago' ? (
    <SoftBadge className={badgeClasses('payment', student.paymentStatus)}>
      pago pendiente
    </SoftBadge>
  ) : null}

  {isExpanded ? <ChevronUp className="h-4 w-4 text-slate-500" /> : <ChevronDown className="h-4 w-4 text-slate-500" />}
</div>
                        </button>

                        {isExpanded ? (
                          <div className="border-t border-slate-100 p-4">
                            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                              <div className="flex-1">
                                {editingStudentId === student.id ? (
                                  <div className="grid gap-3 md:grid-cols-2">
                                    <Input className="border-blue-100 focus-visible:ring-blue-500" value={editingStudentForm.fullName} onChange={(e) => setEditingStudentForm({ ...editingStudentForm, fullName: e.target.value })} />
                                    <Input className="border-blue-100 focus-visible:ring-blue-500" value={editingStudentForm.phone} onChange={(e) => setEditingStudentForm({ ...editingStudentForm, phone: e.target.value })} placeholder="Teléfono / WhatsApp" />
                                    <Select value={editingStudentForm.discipline} onValueChange={(value) => setEditingStudentForm({ ...editingStudentForm, discipline: value })}>
                                      <SelectTrigger className="border-blue-100 focus:ring-blue-500"><SelectValue /></SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="voley">Vóley</SelectItem>
                                        <SelectItem value="basket">Basket</SelectItem>
                                        <SelectItem value="ambas">Ambas</SelectItem>
                                      </SelectContent>
                                    </Select>
                                    <Input className="border-blue-100 focus-visible:ring-blue-500" type="number" value={editingStudentForm.monthlyFee} onChange={(e) => setEditingStudentForm({ ...editingStudentForm, monthlyFee: e.target.value })} />
                                    <Select value={editingStudentForm.status} onValueChange={(value) => setEditingStudentForm({ ...editingStudentForm, status: value })}>
                                      <SelectTrigger className="border-blue-100 focus:ring-blue-500"><SelectValue /></SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="activo">Activo</SelectItem>
                                        <SelectItem value="baja">Baja</SelectItem>
                                      </SelectContent>
                                    </Select>
                                    <div className="md:col-span-2">
                                      <Input className="border-blue-100 focus-visible:ring-blue-500" value={editingStudentForm.note} onChange={(e) => setEditingStudentForm({ ...editingStudentForm, note: e.target.value })} placeholder="Observación" />
                                    </div>
                                  </div>
                                ) : (
                                  <>
                                    <p className="text-lg font-semibold text-slate-900">{student.fullName}</p>
                                    <p className="text-sm text-slate-500">{formatDiscipline(student.discipline)}</p>
                                    <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-slate-600">
                                      <span className="inline-flex items-center gap-1"><Phone className="h-4 w-4" /> {student.phone || 'Sin teléfono'}</span>
                                      {student.phone ? (
                                        <a href={getWhatsappLink(student.phone)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-emerald-700 hover:underline">
                                          <MessageCircle className="h-4 w-4" /> WhatsApp
                                        </a>
                                      ) : null}
                                    </div>
                                    {student.note ? <p className="mt-2 text-sm text-slate-600">{student.note}</p> : null}
                                  </>
                                )}
                              </div>
                              <div className="flex flex-wrap gap-2">
                                <SoftBadge className={badgeClasses('due', student.dueStatus)}>{student.dueStatus}</SoftBadge>
                                <SoftBadge className={badgeClasses('payment', student.paymentStatus)}>{student.paymentStatus}</SoftBadge>
                                <SoftBadge className={badgeClasses('active', student.status)}>{student.status}</SoftBadge>
                              </div>
                            </div>

                            <div className="mt-4 grid gap-3 text-sm md:grid-cols-6">
                              <Info label="Periodo actual" value={student.currentPeriod ? formatPeriodLabel(student.currentPeriod) : '-'} />
                              <Info label="Pensión" value={student.currentPeriod ? money(student.currentPeriod.monthlyFee) : '-'} />
                              <Info label="Pagado" value={money(student.totalPaid)} />
                              <Info label="Deuda" value={money(student.debt)} />
                              <Info label="Tiempo" value={student.currentPeriod ? (student.dueStatus === 'vencido' ? `${Math.abs(student.dueInDays)} días vencido • vence ${student.currentPeriod.dueDate}` : `${student.dueInDays} días • vence ${student.currentPeriod.dueDate}`) : '-'} />
                              <Info label="Historial" value={`${student.periods.length} periodo(s)`} />
                            </div>

                            <div className="mt-4 flex flex-wrap gap-2">
                              {editingStudentId === student.id ? (
                                <>
                                  <Button disabled={saving} className="rounded-2xl bg-blue-600 hover:bg-blue-700" onClick={() => saveEditStudent(student.id)}><Save className="mr-2 h-4 w-4" /> Guardar alumno</Button>
                                  <Button variant="outline" className="rounded-2xl border-slate-200" onClick={() => setEditingStudentId('')}><X className="mr-2 h-4 w-4" /> Cancelar</Button>
                                </>
                              ) : (
                                <Button variant="outline" className="rounded-2xl border-indigo-200 text-indigo-700 hover:bg-indigo-50" onClick={() => startEditStudent(student)}><Pencil className="mr-2 h-4 w-4" /> Editar alumno</Button>
                              )}
                              <Button disabled={saving} variant="outline" className="rounded-2xl border-sky-200 text-sky-700 hover:bg-sky-50" onClick={() => renewStudent(student.id)}><RefreshCw className="mr-2 h-4 w-4" /> Renovar pensión</Button>
                              {student.currentPeriod ? (
                                <Button disabled={saving} variant="outline" className="rounded-2xl border-emerald-200 text-emerald-700 hover:bg-emerald-50" onClick={() => startQuickPayment(student)}>Registrar pago renovación</Button>
                              ) : null}
                              {student.currentPeriod && student.periods.length > 1 && (() => {
                                const currentPeriodDetail = student.periods.find((p) => p.id === student.currentPeriod.id);
                                return (currentPeriodDetail?.payments || []).length === 0;
                              })() ? (
                                <Button disabled={saving} variant="outline" className="rounded-2xl border-rose-200 text-rose-700 hover:bg-rose-50" onClick={() => undoRenewal(student)}>
                                  Eliminar renovación
                                </Button>
                              ) : null}
                              {student.status === 'activo' ? (
                                <Button disabled={saving} variant="outline" className="rounded-2xl border-blue-200 text-blue-700 hover:bg-blue-50" onClick={() => setStudentStatus(student.id, 'baja')}>Dar de baja</Button>
                              ) : (
                                <Button disabled={saving} variant="outline" className="rounded-2xl border-emerald-200 text-emerald-700 hover:bg-emerald-50" onClick={() => setStudentStatus(student.id, 'activo')}>Reactivar</Button>
                              )}
                            </div>

                            <div className="mt-5 rounded-[20px] border border-slate-100 bg-slate-50/70 p-4">
                              <div className="mb-3 flex items-center gap-2 text-slate-700">
                                <History className="h-4 w-4" />
                                <p className="text-sm font-semibold">Historial mensual</p>
                              </div>
                              <div className="space-y-2">
                                {student.periods.map((period) => {
                                  const isExpandedPeriod = !!expandedPeriods[period.id];
                                  return (
                                    <div key={period.id} className="rounded-2xl border border-white bg-white">
                                      <button
                                        type="button"
                                        className="flex w-full items-center justify-between gap-3 p-3 text-left"
                                        onClick={() => togglePeriod(period.id)}
                                      >
                                        <div className="min-w-0 flex-1">
                                          <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-800">
                                            <span>{formatPeriodLabel(period)}</span>
                                            {period.isCurrent ? <span className="text-xs text-blue-600">• Actual</span> : null}
                                          </div>
                                          <div className="mt-1 flex flex-wrap gap-4 text-xs text-slate-500">
                                            <span>Pensión: {money(period.monthlyFee)}</span>
                                            <span>Pagado: {money(period.totalPaid)}</span>
                                            <span>Deuda: {money(period.debt)}</span>
                                            <span>Pagos: {period.payments.length}</span>
                                          </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                          <SoftBadge className={badgeClasses('due', period.dueStatus)}>{period.dueStatus}</SoftBadge>
                                          <SoftBadge className={badgeClasses('payment', period.paymentStatus)}>{period.paymentStatus}</SoftBadge>
                                          {isExpandedPeriod ? <ChevronUp className="h-4 w-4 text-slate-500" /> : <ChevronDown className="h-4 w-4 text-slate-500" />}
                                        </div>
                                      </button>

                                      {isExpandedPeriod ? (
                                        <div className="border-t border-slate-100 p-3">
                                          <div className="grid gap-3 md:grid-cols-3">
                                            <Info label="Pagado" value={money(period.totalPaid)} />
                                            <Info label="Deuda" value={money(period.debt)} />
                                            <Info label="Pagos" value={`${period.payments.length} registro(s)`} />
                                          </div>
                                          <div className="mt-3 flex flex-wrap gap-2">
                                            {editingPeriodId === period.id ? (
                                              <>
                                                <Button disabled={saving} className="rounded-2xl bg-blue-600 hover:bg-blue-700" onClick={() => saveEditPeriod(period.id)}><Save className="mr-2 h-4 w-4" /> Guardar cambios</Button>
                                                <Button variant="outline" className="rounded-2xl border-slate-200" onClick={() => setEditingPeriodId('')}><X className="mr-2 h-4 w-4" /> Cancelar</Button>
                                              </>
                                            ) : (
                                              <>
                                                <Button variant="outline" className="rounded-2xl border-violet-200 text-violet-700 hover:bg-violet-50" onClick={() => startEditPeriod(period)}><Pencil className="mr-2 h-4 w-4" /> Actualizar fechas / monto</Button>
                                                {period.payments.length === 0 ? (
                                                  <Button
                                                    disabled={saving}
                                                    variant="outline"
                                                    className="rounded-2xl border-rose-200 text-rose-700 hover:bg-rose-50"
                                                    onClick={() => {
                                                      if (period.isCurrent) {
                                                        undoRenewal(student);
                                                        return;
                                                      }
                                                      runSave(async () => {
                                                        const { error } = await supabase.from('periods').delete().eq('id', period.id);
                                                        if (error) throw error;
                                                      }, 'Periodo eliminado.');
                                                    }}
                                                  >
                                                    <Trash2 className="mr-2 h-4 w-4" /> Eliminar
                                                  </Button>
                                                ) : null}
                                              </>
                                            )}
                                          </div>

                                          {editingPeriodId === period.id ? (
                                            <div className="mt-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-4">
                                              <p className="mb-3 text-sm font-semibold text-blue-900">Actualizar período</p>
                                              <div className="grid gap-3 md:grid-cols-3">
                                                <Field label="Fecha de inicio">
                                                  <Input className="border-blue-100 focus-visible:ring-blue-500" type="date" value={editingPeriodForm.startDate} onChange={(e) => setEditingPeriodForm({ ...editingPeriodForm, startDate: e.target.value })} />
                                                </Field>
                                                <Field label="Fecha de vencimiento">
                                                  <Input className="border-blue-100 focus-visible:ring-blue-500" type="date" value={editingPeriodForm.dueDate} onChange={(e) => setEditingPeriodForm({ ...editingPeriodForm, dueDate: e.target.value })} />
                                                </Field>
                                                <Field label="Pensión mensual">
                                                  <Input className="border-blue-100 focus-visible:ring-blue-500" type="number" value={editingPeriodForm.monthlyFee} onChange={(e) => setEditingPeriodForm({ ...editingPeriodForm, monthlyFee: e.target.value })} />
                                                </Field>
                                              </div>
                                            </div>
                                          ) : null}

                                          {period.payments.length > 0 ? (
                                            <div className="mt-3 space-y-2">
                                              {period.payments.map((payment) => (
                                                <div key={payment.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                                                  {editingPaymentId === payment.id ? (
                                                    <div className="space-y-3">
                                                      <div className="grid gap-3 md:grid-cols-5">
                                                        <Input className="border-blue-100 focus-visible:ring-blue-500" type="date" value={editingPaymentForm.date} onChange={(e) => setEditingPaymentForm({ ...editingPaymentForm, date: e.target.value })} />
                                                        <Input className="border-blue-100 focus-visible:ring-blue-500" type="number" value={editingPaymentForm.amount} onChange={(e) => setEditingPaymentForm({ ...editingPaymentForm, amount: e.target.value })} />
                                                        <Select value={editingPaymentForm.method} onValueChange={(value) => setEditingPaymentForm({ ...editingPaymentForm, method: value })}>
                                                          <SelectTrigger className="border-blue-100 focus:ring-blue-500"><SelectValue /></SelectTrigger>
                                                          <SelectContent>
                                                            <SelectItem value="efectivo">Efectivo</SelectItem>
                                                            <SelectItem value="yape">Yape</SelectItem>
                                                            <SelectItem value="transferencia">Transferencia</SelectItem>
                                                          </SelectContent>
                                                        </Select>
                                                        <Select value={editingPaymentForm.paymentType} onValueChange={(value) => setEditingPaymentForm({ ...editingPaymentForm, paymentType: value })}>
                                                          <SelectTrigger className="border-blue-100 focus:ring-blue-500"><SelectValue /></SelectTrigger>
                                                          <SelectContent>
                                                            <SelectItem value="pension">Pensión</SelectItem>
                                                            <SelectItem value="matricula">Matrícula</SelectItem>
                                                          </SelectContent>
                                                        </Select>
                                                        <Input className="border-blue-100 focus-visible:ring-blue-500" value={editingPaymentForm.note} onChange={(e) => setEditingPaymentForm({ ...editingPaymentForm, note: e.target.value })} placeholder="Nota" />
                                                      </div>
                                                      <div className="flex flex-wrap gap-2">
                                                        <Button disabled={saving} className="rounded-2xl bg-blue-600 hover:bg-blue-700" onClick={() => saveEditPayment(payment.id)}><Save className="mr-2 h-4 w-4" /> Guardar pago</Button>
                                                        <Button variant="outline" className="rounded-2xl border-slate-200" onClick={() => setEditingPaymentId('')}><X className="mr-2 h-4 w-4" /> Cancelar</Button>
                                                      </div>
                                                    </div>
                                                  ) : (
                                                    <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                                                      <div>
                                                        <p className="text-sm font-medium text-slate-800">{payment.date} • {payment.method} • {formatPaymentType(payment.paymentType || 'pension')}</p>
                                                        {payment.note ? <p className="text-xs text-slate-500">{payment.note}</p> : null}
                                                      </div>
                                                      <div className="flex items-center gap-2">
                                                        <div className="flex flex-col items-end">
                                                          <p className="font-semibold text-blue-700">{money(payment.amount)}</p>
                                                          <p className="text-xs text-slate-500">{formatPaymentType(payment.paymentType || 'pension')}</p>
                                                        </div>
                                                        <Button variant="ghost" size="icon" onClick={() => startEditPayment(payment)}><Pencil className="h-4 w-4" /></Button>
                                                        <Button variant="ghost" size="icon" onClick={() => removePayment(payment.id)}><Trash2 className="h-4 w-4" /></Button>
                                                      </div>
                                                    </div>
                                                  )}
                                                </div>
                                              ))}
                                            </div>
                                          ) : (
                                            <div className="mt-3 rounded-xl border border-dashed border-slate-200 bg-white p-3 text-sm text-slate-500">Sin pagos registrados en este periodo.</div>
                                          )}
                                        </div>
                                      ) : null}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}

                  {filteredStudents.length === 0 ? <div className="rounded-[22px] border border-dashed border-blue-200 bg-blue-50/60 p-8 text-center text-slate-600">No hay alumnos que coincidan con los filtros actuales.</div> : null}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="pagos" className="space-y-4">
            <Card className="rounded-[24px] border-blue-100 bg-white/95 shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-blue-900"><BookOpenCheck className="h-5 w-5 text-blue-600" /> Registrar pago</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-5">
                  <Field label="Alumno">
  <select
    className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
    value={paymentForm.studentId}
    onChange={(e) => {
      const value = e.target.value;
      const selected = studentsWithSummary.find((s) => s.id === value);
      setPaymentForm({
        ...paymentForm,
        studentId: value,
        periodId: selected?.currentPeriod?.id || '',
      });
    }}
  >
    <option value="">Selecciona alumno</option>
    {selectableStudents.map((student) => (
      <option key={student.id} value={student.id}>
        {student.fullName}
      </option>
    ))}
  </select>
</Field>
                  <Field label="Periodo actual"><Input className="border-blue-100 bg-slate-50 focus-visible:ring-blue-500" value={selectedStudent?.currentPeriod ? formatPeriodLabel(selectedStudent.currentPeriod) : ''} readOnly /></Field>
                  <Field label="Fecha"><Input className="border-blue-100 focus-visible:ring-blue-500" type="date" value={paymentForm.date} onChange={(e) => setPaymentForm({ ...paymentForm, date: e.target.value })} /></Field>
                  <Field label="Monto"><Input className="border-blue-100 focus-visible:ring-blue-500" type="number" value={paymentForm.amount} onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })} /></Field>
                  <Field label="Método">
  <select
    className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
    value={paymentForm.method}
    onChange={(e) => setPaymentForm({ ...paymentForm, method: e.target.value })}
  >
    <option value="efectivo">Efectivo</option>
    <option value="yape">Yape</option>
    <option value="transferencia">Transferencia</option>
  </select>
</Field>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-4">
                  <Info label="Pensión" value={money(selectedStudentFee)} />
                  <Info label="Pagado" value={money(selectedStudentPaid)} />
                  <Info label="Saldo pendiente" value={money(selectedStudentDebt)} />
                  <div className="flex items-end">
                    <Button type="button" variant="outline" className="w-full rounded-2xl border-emerald-200 text-emerald-700 hover:bg-emerald-50" onClick={() => setPaymentForm((prev) => ({ ...prev, amount: selectedStudentDebt > 0 ? String(selectedStudentDebt) : '', note: selectedStudentDebt > 0 ? 'Completa saldo' : prev.note }))} disabled={!selectedStudent || selectedStudentDebt <= 0}>
                      Completar saldo
                    </Button>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-3">
                  <Field label="Tipo de pago">
  <select
    className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
    value={paymentForm.paymentType}
    onChange={(e) => setPaymentForm({ ...paymentForm, paymentType: e.target.value })}
  >
    <option value="pension">Pensión</option>
    <option value="matricula">Matrícula</option>
  </select>
</Field>
                  <div className="md:col-span-2">
                    <Field label="Nota"><Input className="border-blue-100 focus-visible:ring-blue-500" value={paymentForm.note} onChange={(e) => setPaymentForm({ ...paymentForm, note: e.target.value })} placeholder="Ej. pago parcial" /></Field>
                  </div>
                </div>

                <div className="mt-4 flex gap-2">
                  <Button disabled={saving} onClick={addPayment} className="rounded-2xl bg-blue-600 hover:bg-blue-700">{saving ? 'Guardando...' : 'Guardar pago'}</Button>
                  <Button variant="outline" className="rounded-2xl border-slate-200" onClick={() => resetPaymentForm(false)}>Limpiar</Button>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-[24px] border-blue-100 bg-white/95 shadow-sm">
              <CardHeader><CardTitle className="text-blue-900">Historial de pagos</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {data.payments.map((payment) => {
                    const student = data.students.find((s) => s.id === payment.studentId);
                    const period = data.periods.find((p) => p.id === payment.periodId);
                    return (
                      <div key={payment.id} className="rounded-2xl border border-blue-100 bg-white p-4">
                        {editingPaymentId === payment.id ? (
                          <div className="space-y-3">
                            <div>
                              <p className="font-medium text-slate-900">{student?.fullName || 'Alumno no encontrado'}</p>
                              {period ? <p className="text-sm text-slate-500">Periodo: {formatPeriodLabel(period)}</p> : null}
                            </div>
                            <div className="grid gap-3 md:grid-cols-5">
                              <Input className="border-blue-100 focus-visible:ring-blue-500" type="date" value={editingPaymentForm.date} onChange={(e) => setEditingPaymentForm({ ...editingPaymentForm, date: e.target.value })} />
                              <Input className="border-blue-100 focus-visible:ring-blue-500" type="number" value={editingPaymentForm.amount} onChange={(e) => setEditingPaymentForm({ ...editingPaymentForm, amount: e.target.value })} />
                              <Select value={editingPaymentForm.method} onValueChange={(value) => setEditingPaymentForm({ ...editingPaymentForm, method: value })}>
                                <SelectTrigger className="border-blue-100 focus:ring-blue-500"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="efectivo">Efectivo</SelectItem>
                                  <SelectItem value="yape">Yape</SelectItem>
                                  <SelectItem value="transferencia">Transferencia</SelectItem>
                                </SelectContent>
                              </Select>
                              <Select value={editingPaymentForm.paymentType} onValueChange={(value) => setEditingPaymentForm({ ...editingPaymentForm, paymentType: value })}>
                                <SelectTrigger className="border-blue-100 focus:ring-blue-500"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="pension">Pensión</SelectItem>
                                  <SelectItem value="matricula">Matrícula</SelectItem>
                                </SelectContent>
                              </Select>
                              <Input className="border-blue-100 focus-visible:ring-blue-500" value={editingPaymentForm.note} onChange={(e) => setEditingPaymentForm({ ...editingPaymentForm, note: e.target.value })} placeholder="Nota" />
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <Button disabled={saving} className="rounded-2xl bg-blue-600 hover:bg-blue-700" onClick={() => saveEditPayment(payment.id)}><Save className="mr-2 h-4 w-4" /> Guardar pago</Button>
                              <Button variant="outline" className="rounded-2xl border-slate-200" onClick={() => setEditingPaymentId('')}><X className="mr-2 h-4 w-4" /> Cancelar</Button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                            <div>
                              <p className="font-medium text-slate-900">{student?.fullName || 'Alumno no encontrado'}</p>
                              <p className="text-sm text-slate-500">{payment.date} • {payment.method} • {formatPaymentType(payment.paymentType || 'pension')}</p>
                              {period ? <p className="text-sm text-slate-500">Periodo: {formatPeriodLabel(period)}</p> : null}
                              {payment.note ? <p className="text-sm text-slate-500">{payment.note}</p> : null}
                            </div>
                            <div className="flex items-center gap-3">
                              <div className="flex flex-col items-end">
                                <p className="font-semibold text-blue-700">{money(payment.amount)}</p>
                                <p className="text-xs text-slate-500">{formatPaymentType(payment.paymentType || 'pension')}</p>
                              </div>
                              <Button variant="ghost" size="icon" onClick={() => startEditPayment(payment)}><Pencil className="h-4 w-4" /></Button>
                              <Button variant="ghost" size="icon" onClick={() => removePayment(payment.id)}><Trash2 className="h-4 w-4" /></Button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {data.payments.length === 0 ? <div className="rounded-[22px] border border-dashed border-blue-200 bg-blue-50/60 p-8 text-center text-slate-600">Aún no registras pagos.</div> : null}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="gastos" className="space-y-4">
            <Card className="rounded-[24px] border-blue-100 bg-white/95 shadow-sm">
              <CardHeader><CardTitle className="text-blue-900">Registrar gasto</CardTitle></CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-4">
                  <Field label="Fecha"><Input className="border-blue-100 focus-visible:ring-blue-500" type="date" value={expenseForm.date} onChange={(e) => setExpenseForm({ ...expenseForm, date: e.target.value })} /></Field>
                  <Field label="Concepto"><Input className="border-blue-100 focus-visible:ring-blue-500" value={expenseForm.concept} onChange={(e) => setExpenseForm({ ...expenseForm, concept: e.target.value })} /></Field>
                  <Field label="Monto"><Input className="border-blue-100 focus-visible:ring-blue-500" type="number" value={expenseForm.amount} onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })} /></Field>
                  <Field label="Categoría">
  <select
    className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
    value={expenseForm.category}
    onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
  >
    <option value="operativo">Operativo</option>
    <option value="material">Material</option>
    <option value="canchas">Canchas</option>
    <option value="planilla">Planilla</option>
  </select>
</Field>
                </div>
                <Button disabled={saving} onClick={addExpense} className="mt-4 rounded-2xl bg-blue-600 hover:bg-blue-700">Guardar gasto</Button>
              </CardContent>
            </Card>

            <Card className="rounded-[24px] border-blue-100 bg-white/95 shadow-sm">
              <CardHeader><CardTitle className="text-blue-900">Historial de gastos</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {data.expenses.map((expense) => (
                    <div key={expense.id} className="flex flex-col gap-3 rounded-2xl border border-blue-100 bg-white p-4 md:flex-row md:items-center md:justify-between">
                      <div>
                        <p className="font-medium text-slate-900">{expense.concept}</p>
                        <p className="text-sm text-slate-500">{expense.date} • {expense.category}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <p className="font-semibold text-slate-700">{money(expense.amount)}</p>
                        <Button variant="ghost" size="icon" onClick={() => removeExpense(expense.id)}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </div>
                  ))}
                  {data.expenses.length === 0 ? <div className="rounded-[22px] border border-dashed border-blue-200 bg-blue-50/60 p-8 text-center text-slate-600">Aún no registras gastos.</div> : null}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="caja" className="space-y-4">
            <Card className="rounded-[24px] border-blue-100 bg-white/95 shadow-sm">
              <CardHeader><CardTitle className="text-blue-900">Cuadre de caja</CardTitle></CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-3">
                  <SummaryBox label="Total ingresos" value={money(incomeTotal)} tone="blue" />
                  <SummaryBox label="Total gastos" value={money(expenseTotal)} tone="slate" />
                  <SummaryBox label="Saldo final" value={money(cashBalance)} tone="emerald" />
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function StatCard({ title, value, subtitle = '', icon, tone = 'blue', onClick }) {
  const tones = {
    blue: 'from-blue-600 via-blue-500 to-sky-500 text-white',
    sky: 'from-cyan-500 via-sky-500 to-blue-500 text-white',
    amber: 'from-amber-500 via-orange-500 to-orange-400 text-white',
    red: 'from-rose-500 via-pink-500 to-red-500 text-white',
  };

  const content = (
    <Card className={`overflow-hidden rounded-[24px] border-0 bg-gradient-to-br ${tones[tone]} shadow-lg transition ${onClick ? 'cursor-pointer hover:-translate-y-1 hover:shadow-xl' : ''}`}>
      <CardContent className="relative flex items-center justify-between px-7 pt-9 pb-7">
        <div className="flex flex-col justify-center pt-1">
  <p className="text-base font-semibold text-white/95">{title}</p>
  <p className="mt-3 text-2xl font-bold md:text-3xl">{value}</p>
  {subtitle ? <p className="mt-4 text-sm text-white/80">{subtitle}</p> : null}
</div>
        <div className="rounded-2xl bg-white/15 p-3 backdrop-blur-sm shadow-inner ring-1 ring-white/10">{icon}</div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/10 to-transparent" />
      </CardContent>
    </Card>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="text-left">
        {content}
      </button>
    );
  }

  return content;
}

function MiniAlert({ title, value, subtitle, icon, tone = 'amber', onClick, active = false }) {
  const tones = {
    amber: 'border-amber-200 bg-amber-50 text-amber-800',
    orange: 'border-orange-200 bg-orange-50 text-orange-800',
    rose: 'border-rose-200 bg-rose-50 text-rose-800',
    slate: 'border-slate-200 bg-white text-slate-700',
  };
  return (
    <button type="button" onClick={onClick} className={`rounded-[22px] border p-4 text-left shadow-sm transition hover:scale-[1.01] ${tones[tone]} ${active ? 'ring-2 ring-blue-500' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium">{title}</p>
          <p className="mt-1 text-2xl font-bold">{value}</p>
          <p className="mt-1 text-xs opacity-80">{subtitle}</p>
        </div>
        <div className="rounded-2xl bg-white/60 p-2">{icon}</div>
      </div>
    </button>
  );
}

function SoftBadge({ children, className = '' }) {
  return <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold capitalize ${className}`}>{children}</span>;
}

function SummaryBox({ label, value, tone = 'blue' }) {
  const tones = {
    blue: 'border-blue-100 bg-blue-50 text-blue-900',
    slate: 'border-slate-200 bg-slate-50 text-slate-900',
    emerald: 'border-emerald-100 bg-emerald-50 text-emerald-900',
  };
  return (
    <div className={`rounded-[22px] border p-5 ${tones[tone]}`}>
      <p className="text-sm opacity-80">{label}</p>
      <p className="mt-2 text-2xl font-bold">{value}</p>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div className="space-y-2">
      <Label className="text-slate-700">{label}</Label>
      {children}
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 font-semibold text-slate-800">{value}</p>
    </div>
  );
}
const TabsContext = React.createContext()

function Tabs({ value, onValueChange, className = '', children }) {
  return (
    <TabsContext.Provider value={{ value, onValueChange }}>
      <div className={className}>{children}</div>
    </TabsContext.Provider>
  )
}

function TabsList({ className = '', children }) {
  return <div className={className}>{children}</div>
}

function TabsTrigger({ value, className = '', children }) {
  const ctx = React.useContext(TabsContext)
  const active = ctx?.value === value

  return (
    <button
      type="button"
      onClick={() => ctx?.onValueChange?.(value)}
      className={`${className} ${active ? 'bg-blue-600 text-white' : ''}`}
    >
      {children}
    </button>
  )
}

function TabsContent({ value, className = '', children }) {
  const ctx = React.useContext(TabsContext)
  if (ctx?.value !== value) return null
  return <div className={className}>{children}</div>
}
function Card({ className = '', ...props }) {
  return <div className={`rounded-xl border bg-white text-slate-950 shadow-sm ${className}`} {...props} />
}

function CardHeader({ className = '', ...props }) {
  return <div className={`flex flex-col space-y-1.5 p-6 ${className}`} {...props} />
}

function CardTitle({ className = '', ...props }) {
  return <h3 className={`font-semibold leading-none tracking-tight ${className}`} {...props} />
}

function CardContent({ className = '', ...props }) {
  return <div className={`p-6 pt-0 ${className}`} {...props} />
}

function Button({ className = '', variant = 'default', size = 'default', ...props }) {
  const variantClass =
    variant === 'outline'
      ? 'border border-slate-200 bg-white hover:bg-slate-50 text-slate-900'
      : variant === 'ghost'
        ? 'hover:bg-slate-100 text-slate-900'
        : 'bg-blue-600 text-white hover:bg-blue-700'

  const sizeClass = size === 'icon' ? 'h-10 w-10' : 'h-10 px-4 py-2'

  return (
    <button
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition disabled:pointer-events-none disabled:opacity-50 ${variantClass} ${sizeClass} ${className}`}
      {...props}
    />
  )
}

function Input({ className = '', type = 'text', ...props }) {
  return (
    <input
      type={type}
      className={`flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 ${className}`}
      {...props}
    />
  )
}

function Label({ className = '', ...props }) {
  return <label className={`text-sm font-medium ${className}`} {...props} />
}

const SelectContext = React.createContext()

function Select({ value, onValueChange, children }) {
  return (
    <SelectContext.Provider value={{ value, onValueChange }}>
      <div>{children}</div>
    </SelectContext.Provider>
  )
}

function SelectTrigger({ className = '', children }) {
  return <div className={className}>{children}</div>
}

function SelectValue({ placeholder }) {
  const ctx = React.useContext(SelectContext)
  return <span>{ctx?.value || placeholder || ''}</span>
}

function SelectContent({ children }) {
  const ctx = React.useContext(SelectContext)
  return (
    <select
      className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
      value={ctx?.value || ''}
      onChange={(e) => ctx?.onValueChange?.(e.target.value)}
    >
      {children}
    </select>
  )
}

function SelectItem({ value, children }) {
  return <option value={value}>{children}</option>
}
