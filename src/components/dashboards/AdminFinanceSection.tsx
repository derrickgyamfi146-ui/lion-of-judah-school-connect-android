import React, { useState } from 'react';
import { CheckCircle2, Download, Loader2, XCircle } from 'lucide-react';
import { apiRequest, ApiError, formatDate, formatGHS } from '../../utils/api';

interface AdminFinanceSectionProps {
  token: string;
  students: Array<{
    id: string;
    admission_number: string;
    first_name: string;
    last_name: string;
    classes?: { name: string } | null;
  }>;
  classes: Array<{ id: string; name: string }>;
  fees: Array<{
    id: string;
    student_id: string;
    term: string;
    title: string;
    amount_due: number;
    amount_paid: number;
    due_date: string;
    status: string;
    students?: {
      id: string;
      admission_number: string;
      first_name: string;
      last_name: string;
      classes?: { name: string } | null;
    } | null;
  }>;
  payments: Array<{
    id: string;
    fee_id: string;
    amount: number;
    payment_method: string;
    reference_number: string;
    receipt_number?: string | null;
    payment_date: string;
    status: 'pending' | 'verified' | 'rejected';
    students?: { admission_number: string; first_name: string; last_name: string } | null;
    fees?: { title: string; term: string } | null;
  }>;
  onRefresh: () => Promise<void>;
}

export const AdminFinanceSection: React.FC<AdminFinanceSectionProps> = ({
  token,
  students,
  classes,
  fees,
  payments,
  onRefresh,
}) => {
  const [subTab, setSubTab] = useState<'fees' | 'payments' | 'report'>('fees');
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Issue fee form
  const [targetType, setTargetType] = useState<'student' | 'class'>('student');
  const [studentId, setStudentId] = useState('');
  const [classId, setClassId] = useState('');
  const [term, setTerm] = useState('Term 1');
  const [title, setTitle] = useState('Tuition & Academic Fees');
  const [amountDue, setAmountDue] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [submittingFee, setSubmittingFee] = useState(false);

  // Record payment form
  const [feeId, setFeeId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('Mobile Money (MTN/Telecel)');
  const [refNumber, setRefNumber] = useState('');
  const [verifyNow, setVerifyNow] = useState(false);
  const [submittingPay, setSubmittingPay] = useState(false);

  const handleIssueFee = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setSubmittingFee(true);
    try {
      const res = await apiRequest<{ count: number }>('/api/admin/fees', {
        method: 'POST',
        token,
        body: {
          studentId: targetType === 'student' ? studentId : undefined,
          classId: targetType === 'class' ? classId : undefined,
          term,
          title,
          amountDue: Number(amountDue),
          dueDate,
        },
      });
      setAmountDue('');
      setFeedback(`Issued fee invoice for ${res.count} student(s).`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create fee invoice.');
    } finally {
      setSubmittingFee(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setSubmittingPay(true);
    try {
      await apiRequest('/api/admin/payments', {
        method: 'POST',
        token,
        body: {
          feeId,
          amount: Number(payAmount),
          paymentMethod: payMethod,
          referenceNumber: refNumber,
          verifyNow,
        },
      });
      setPayAmount('');
      setRefNumber('');
      setFeedback(
        verifyNow
          ? 'Payment verified and receipt issued.'
          : 'Payment logged as pending verification.'
      );
      await onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to record payment.');
    } finally {
      setSubmittingPay(false);
    }
  };

  const handleVerifyAction = async (id: string, action: 'verify' | 'reject') => {
    setError(null);
    setFeedback(null);
    try {
      await apiRequest(`/api/admin/payments/${id}/verify`, {
        method: 'POST',
        token,
        body: { action },
      });
      setFeedback(action === 'verify' ? 'Payment verified and receipt generated.' : 'Payment rejected.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update payment status.');
    }
  };

  const totalDue = fees.reduce((s, f) => s + Number(f.amount_due || 0), 0);
  const totalCollected = fees.reduce((s, f) => s + Number(f.amount_paid || 0), 0);
  const outstanding = Math.max(0, totalDue - totalCollected);
  const pendingTotal = payments
    .filter((p) => p.status === 'pending')
    .reduce((s, p) => s + Number(p.amount || 0), 0);

  const filteredFees = fees.filter((f) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const name = `${f.students?.first_name || ''} ${f.students?.last_name || ''} ${f.students?.admission_number || ''} ${f.title}`.toLowerCase();
    return name.includes(q);
  });

  const exportCsv = () => {
    const headers = ['Admission No', 'Student', 'Class', 'Term', 'Fee Title', 'Amount Due (GHS)', 'Paid (GHS)', 'Balance (GHS)', 'Status', 'Due Date'];
    const rows = fees.map((f) => [
      f.students?.admission_number || '',
      `${f.students?.first_name || ''} ${f.students?.last_name || ''}`.trim(),
      f.students?.classes?.name || '',
      f.term,
      f.title,
      Number(f.amount_due).toFixed(2),
      Number(f.amount_paid).toFixed(2),
      Math.max(0, Number(f.amount_due) - Number(f.amount_paid)).toFixed(2),
      f.status,
      f.due_date,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `lionheart-financial-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Financial KPI Summary */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
          <p className="text-xs text-[#5A677D]">Total Billed</p>
          <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#0B1F3A]">
            {formatGHS(totalDue)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
          <p className="text-xs text-[#5A677D]">Verified Collected</p>
          <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#15803D]">
            {formatGHS(totalCollected)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
          <p className="text-xs text-[#5A677D]">Outstanding Balance</p>
          <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#B91C1C]">
            {formatGHS(outstanding)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
          <p className="text-xs text-[#5A677D]">Pending Verification</p>
          <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#B45309]">
            {formatGHS(pendingTotal)}
          </p>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-white border border-[#0B1F3A]/10">
          {(
            [
              { id: 'fees', label: 'Fee Invoices' },
              { id: 'payments', label: 'Payments & Verification' },
              { id: 'report', label: 'Financial Report' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold cursor-pointer ${
                subTab === t.id ? 'bg-[#0B1F3A] text-white' : 'text-[#4B5970]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={exportCsv}
          disabled={fees.length === 0}
          className="min-h-[40px] px-4 rounded-xl border border-[#0B1F3A]/15 bg-white text-xs font-semibold text-[#0B1F3A] inline-flex items-center gap-2 disabled:opacity-40 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Export CSV Report
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-[#FEF2F2] border border-[#B91C1C]/20 p-3.5 text-sm text-[#991B1B]">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-xl bg-[#F0FDF4] border border-[#15803D]/20 p-3.5 text-sm text-[#166534]">
          {feedback}
        </div>
      )}

      {subTab === 'fees' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleIssueFee}
            className="lg:col-span-4 bg-white rounded-2xl border border-[#0B1F3A]/10 p-5 space-y-4"
          >
            <h3 className="font-display text-lg font-bold text-[#0B1F3A]">Issue School Fee</h3>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#FAF8F3]">
              <button
                type="button"
                onClick={() => setTargetType('student')}
                className={`min-h-[36px] rounded-lg text-xs font-semibold cursor-pointer ${
                  targetType === 'student' ? 'bg-[#0B1F3A] text-white' : 'text-[#4B5970]'
                }`}
              >
                Single Student
              </button>
              <button
                type="button"
                onClick={() => setTargetType('class')}
                className={`min-h-[36px] rounded-lg text-xs font-semibold cursor-pointer ${
                  targetType === 'class' ? 'bg-[#0B1F3A] text-white' : 'text-[#4B5970]'
                }`}
              >
                Entire Class
              </button>
            </div>

            {targetType === 'student' ? (
              <div>
                <label className="block text-xs font-medium mb-1">Student</label>
                <select
                  required
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                >
                  <option value="">Select student</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.first_name} {s.last_name} ({s.admission_number})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium mb-1">Class</label>
                <select
                  required
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                >
                  <option value="">Select class</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Term</label>
                <select
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                >
                  <option value="Term 1">Term 1</option>
                  <option value="Term 2">Term 2</option>
                  <option value="Term 3">Term 3</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Amount (GHS)</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={amountDue}
                  onChange={(e) => setAmountDue(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Fee Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Due Date</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submittingFee}
              className="w-full min-h-[44px] rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {submittingFee && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Issue Fee Invoice</span>
            </button>
          </form>

          <div className="lg:col-span-8 bg-white rounded-2xl border border-[#0B1F3A]/10 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-lg font-bold text-[#0B1F3A]">Student Fee Balances</h3>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student or fee..."
                className="min-h-[40px] px-3.5 rounded-xl border border-[#0B1F3A]/20 text-sm w-full sm:w-64"
              />
            </div>

            {filteredFees.length === 0 ? (
              <p className="text-sm text-[#5A677D] py-8 text-center">
                No fee records found. Issue a fee invoice to begin tracking balances.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#0B1F3A]/10 text-left text-xs text-[#5A677D]">
                      <th className="py-2 pr-3">Student</th>
                      <th className="py-2 pr-3">Fee</th>
                      <th className="py-2 pr-3 text-right">Due</th>
                      <th className="py-2 pr-3 text-right">Paid</th>
                      <th className="py-2 pr-3 text-right">Balance</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#0B1F3A]/10">
                    {filteredFees.map((f) => {
                      const rem = Math.max(0, Number(f.amount_due) - Number(f.amount_paid));
                      return (
                        <tr key={f.id}>
                          <td className="py-2.5 pr-3 font-medium">
                            {f.students?.first_name} {f.students?.last_name}
                            <div className="text-xs text-[#5A677D]">
                              {f.students?.admission_number} · {f.students?.classes?.name || '—'}
                            </div>
                          </td>
                          <td className="py-2.5 pr-3">
                            {f.title}
                            <div className="text-xs text-[#5A677D]">
                              {f.term} · Due {formatDate(f.due_date)}
                            </div>
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono-tabular">
                            {formatGHS(f.amount_due)}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono-tabular text-[#15803D]">
                            {formatGHS(f.amount_paid)}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono-tabular font-bold text-[#B91C1C]">
                            {formatGHS(rem)}
                          </td>
                          <td className="py-2.5 capitalize text-xs font-semibold">{f.status}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'payments' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleRecordPayment}
            className="lg:col-span-4 bg-white rounded-2xl border border-[#0B1F3A]/10 p-5 space-y-4"
          >
            <h3 className="font-display text-lg font-bold text-[#0B1F3A]">Record Payment</h3>
            <div>
              <label className="block text-xs font-medium mb-1">Fee Invoice</label>
              <select
                required
                value={feeId}
                onChange={(e) => setFeeId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
              >
                <option value="">Select invoice</option>
                {fees
                  .filter((f) => f.status !== 'paid')
                  .map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.students?.first_name} {f.students?.last_name} — {f.title} (Bal:{' '}
                      {formatGHS(Math.max(0, Number(f.amount_due) - Number(f.amount_paid)))})
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Amount Paid (GHS)</label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Payment Method</label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
              >
                <option value="Mobile Money (MTN/Telecel)">Mobile Money (MTN/Telecel)</option>
                <option value="Bank Transfer / Deposit">Bank Transfer / Deposit</option>
                <option value="Cash at Bursar Office">Cash at Bursar Office</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Transaction Reference</label>
              <input
                type="text"
                required
                value={refNumber}
                onChange={(e) => setRefNumber(e.target.value)}
                placeholder="Bank slip or MoMo Transaction ID"
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm font-mono"
              />
            </div>
            <label className="flex items-start gap-2 text-xs text-[#3E4C63] cursor-pointer">
              <input
                type="checkbox"
                checked={verifyNow}
                onChange={(e) => setVerifyNow(e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-[#0B1F3A]"
              />
              <span>
                I have verified this payment transaction and authorize issuing an official receipt now.
              </span>
            </label>
            <button
              type="submit"
              disabled={submittingPay}
              className="w-full min-h-[44px] rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold cursor-pointer"
            >
              {submittingPay ? 'Saving...' : 'Submit Payment Record'}
            </button>
          </form>

          <div className="lg:col-span-8 bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
            <h3 className="font-display text-lg font-bold text-[#0B1F3A] mb-4">
              Transaction History &amp; Verification
            </h3>
            {payments.length === 0 ? (
              <p className="text-sm text-[#5A677D] py-8 text-center">No payment transactions recorded yet.</p>
            ) : (
              <div className="divide-y divide-[#0B1F3A]/10">
                {payments.map((p) => (
                  <div
                    key={p.id}
                    className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#0B1F3A]">
                        {p.students?.first_name} {p.students?.last_name} · {formatGHS(p.amount)}
                      </p>
                      <p className="text-xs text-[#5A677D]">
                        {formatDate(p.payment_date)} · {p.payment_method} · Ref:{' '}
                        <span className="font-mono">{p.reference_number}</span>
                        {p.receipt_number ? ` · Receipt: ${p.receipt_number}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {p.status === 'pending' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleVerifyAction(p.id, 'verify')}
                            className="min-h-[36px] px-3 rounded-lg bg-[#15803D] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Verify
                          </button>
                          <button
                            type="button"
                            onClick={() => handleVerifyAction(p.id, 'reject')}
                            className="min-h-[36px] px-3 rounded-lg border border-[#B91C1C]/30 text-[#B91C1C] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        </>
                      ) : (
                        <span
                          className={`text-xs font-bold capitalize ${
                            p.status === 'verified' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                          }`}
                        >
                          {p.status}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'report' && (
        <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-6 space-y-4">
          <h3 className="font-display text-lg font-bold text-[#0B1F3A]">
            Collection Summary by Term
          </h3>
          {fees.length === 0 ? (
            <p className="text-sm text-[#5A677D]">No financial records to summarize yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#0B1F3A]/10 text-left text-xs text-[#5A677D]">
                    <th className="py-2 pr-4">Term</th>
                    <th className="py-2 pr-4 text-right">Invoices</th>
                    <th className="py-2 pr-4 text-right">Total Billed</th>
                    <th className="py-2 pr-4 text-right">Verified Collected</th>
                    <th className="py-2 text-right">Outstanding</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0B1F3A]/10">
                  {Array.from(new Set(fees.map((f) => f.term))).map((termName) => {
                    const items = fees.filter((f) => f.term === termName);
                    const due = items.reduce((s, f) => s + Number(f.amount_due), 0);
                    const paid = items.reduce((s, f) => s + Number(f.amount_paid), 0);
                    return (
                      <tr key={termName}>
                        <td className="py-3 pr-4 font-semibold">{termName}</td>
                        <td className="py-3 pr-4 text-right tabular-nums">{items.length}</td>
                        <td className="py-3 pr-4 text-right font-mono-tabular">{formatGHS(due)}</td>
                        <td className="py-3 pr-4 text-right font-mono-tabular text-[#15803D]">
                          {formatGHS(paid)}
                        </td>
                        <td className="py-3 text-right font-mono-tabular text-[#B91C1C]">
                          {formatGHS(Math.max(0, due - paid))}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
