import React, { useEffect, useMemo, useState } from 'react';
import { api, Employee, SalaryRecord } from '@vendia/shared';
import { useNavigate } from 'react-router-dom';
import { MessageModal } from '../../components/MessageModal';

type RowState = {
  employee: Employee;
  record: SalaryRecord | null;
  values: {
    base_salary: string;
    allowance: string;
    overtime: string;
    other_income: string;
    social_security: string;
    insurance: string;
    tax: string;
    other_deduction: string;
    notes: string;
  };
  dirty: boolean;
  saving: boolean;
};

const num = (v: string | number | null | undefined): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const fmt = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const THAI_MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม',
];

export const SalaryList: React.FC = () => {
  const navigate = useNavigate();
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [records, setRecords] = useState<SalaryRecord[]>([]);
  const [rows, setRows] = useState<RowState[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<{ type: 'success' | 'danger'; message: string } | null>(null);

  const period = useMemo(() => `${month}-01`, [month]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [empRes, salRes] = await Promise.all([
        api.get('/salary/employees'),
        api.get('/salary', { params: { period } }),
      ]);
      const emps: Employee[] = Array.isArray(empRes.data) ? empRes.data : [];
      const recs: SalaryRecord[] = Array.isArray(salRes.data) ? salRes.data : [];
      setEmployees(emps);
      setRecords(recs);

      const newRows: RowState[] = emps.map((emp) => {
        const rec = recs.find((r) => r.user_id === emp.id) || null;
        return {
          employee: emp,
          record: rec,
          dirty: false,
          saving: false,
          values: {
            base_salary: rec ? String(num(rec.base_salary)) : (emp.base_salary ? String(num(emp.base_salary)) : '0'),
            allowance: rec ? String(num(rec.allowance)) : '0',
            overtime: rec ? String(num(rec.overtime)) : '0',
            other_income: rec ? String(num(rec.other_income)) : '0',
            social_security: rec ? String(num(rec.social_security)) : '0',
            insurance: rec ? String(num(rec.insurance)) : '0',
            tax: rec ? String(num(rec.tax)) : '0',
            other_deduction: rec ? String(num(rec.other_deduction)) : '0',
            notes: rec?.notes || '',
          },
        };
      });
      setRows(newRows);
    } catch (err: any) {
      setModal({ type: 'danger', message: err?.response?.data?.message || 'โหลดข้อมูลไม่สำเร็จ' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period]);

  const updateRow = (employeeId: number, field: keyof RowState['values'], value: string) => {
    setRows((prev) =>
      prev.map((r) =>
        r.employee.id === employeeId ? { ...r, values: { ...r.values, [field]: value }, dirty: true } : r
      )
    );
  };

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => {
        acc.base_salary += num(r.values.base_salary);
        acc.allowance += num(r.values.allowance);
        acc.overtime += num(r.values.overtime);
        acc.other_income += num(r.values.other_income);
        acc.social_security += num(r.values.social_security);
        acc.insurance += num(r.values.insurance);
        acc.tax += num(r.values.tax);
        acc.other_deduction += num(r.values.other_deduction);
        return acc;
      },
      { base_salary: 0, allowance: 0, overtime: 0, other_income: 0, social_security: 0, insurance: 0, tax: 0, other_deduction: 0 }
    );
  }, [rows]);

  const totalIncome = totals.base_salary + totals.allowance + totals.overtime + totals.other_income;
  const totalDeduction = totals.social_security + totals.insurance + totals.tax + totals.other_deduction;
  const totalNet = totalIncome - totalDeduction;

  const saveRow = async (row: RowState) => {
    const payload = {
      user_id: row.employee.id,
      period,
      base_salary: num(row.values.base_salary),
      allowance: num(row.values.allowance),
      overtime: num(row.values.overtime),
      other_income: num(row.values.other_income),
      social_security: num(row.values.social_security),
      insurance: num(row.values.insurance),
      tax: num(row.values.tax),
      other_deduction: num(row.values.other_deduction),
      notes: row.values.notes.trim() || null,
    };
    setRows((prev) => prev.map((r) => (r.employee.id === row.employee.id ? { ...r, saving: true } : r)));
    try {
      let res;
      if (row.record) {
        res = await api.put(`/salary/${row.record.id}`, payload);
      } else {
        res = await api.post('/salary', payload);
      }
      const saved: SalaryRecord = res.data;
      setRows((prev) =>
        prev.map((r) =>
          r.employee.id === row.employee.id
            ? { ...r, record: saved, dirty: false, saving: false }
            : r
        )
      );
      setRecords((prev) => {
        const others = prev.filter((r) => r.user_id !== row.employee.id);
        return [...others, saved];
      });
      setModal({ type: 'success', message: `บันทึกเงินเดือนของ ${row.employee.name} แล้ว` });
    } catch (err: any) {
      setRows((prev) => prev.map((r) => (r.employee.id === row.employee.id ? { ...r, saving: false } : r)));
      setModal({ type: 'danger', message: err?.response?.data?.message || 'บันทึกไม่สำเร็จ' });
    }
  };

  const deleteRow = async (row: RowState) => {
    if (!row.record) return;
    if (!window.confirm(`ลบบันทึกเงินเดือนของ ${row.employee.name}?`)) return;
    try {
      await api.delete(`/salary/${row.record.id}`);
      setRows((prev) =>
        prev.map((r) =>
          r.employee.id === row.employee.id
            ? { ...r, record: null, dirty: true }
            : r
        )
      );
      setModal({ type: 'success', message: 'ลบแล้ว' });
    } catch (err: any) {
      setModal({ type: 'danger', message: err?.response?.data?.message || 'ลบไม่สำเร็จ' });
    }
  };

  const monthLabel = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    return `${THAI_MONTHS[m - 1] || ''} ${y + 543}`;
  }, [month]);

  const printSummary = () => {
    const w = window.open(`/print/salary?month=${month}`, '_blank');
    if (!w) setModal({ type: 'danger', message: 'เปิดหน้าพิมพ์ไม่ได้ กรุณาอนุญาต Pop-up' });
  };

  const printCertificate = (employeeId: number) => {
    const w = window.open(`/print/salary?mode=certificate&user_id=${employeeId}&month=${month}`, '_blank');
    if (!w) setModal({ type: 'danger', message: 'เปิดหน้าพิมพ์ไม่ได้ กรุณาอนุญาต Pop-up' });
  };

  const printSlip = (employeeId: number) => {
    const w = window.open(`/print/salary?mode=slip&user_id=${employeeId}&month=${month}`, '_blank');
    if (!w) setModal({ type: 'danger', message: 'เปิดหน้าพิมพ์ไม่ได้ กรุณาอนุญาต Pop-up' });
  };

  const cellInput = (row: RowState, field: keyof RowState['values']) => (
    <input
      type="number"
      min="0"
      step="0.01"
      className="form-control form-control-sm text-end"
      value={row.values[field]}
      onChange={(e) => updateRow(row.employee.id, field, e.target.value)}
      style={{ minWidth: '70px', fontSize: '12px' }}
    />
  );

  return (
    <div className="container-fluid p-2 p-md-4 admin-page">
      <MessageModal
        open={modal !== null}
        type={modal?.type || 'success'}
        title={modal?.type === 'danger' ? 'ไม่สำเร็จ' : 'สำเร็จ'}
        message={modal?.message || ''}
        okLabel="ตกลง"
        onClose={() => setModal(null)}
        zIndex={2500}
      />

      <div className="admin-page-header">
        <h2 className="m-0">💼 เงินเดือนรายเดือน</h2>
        <div className="admin-page-actions d-flex flex-wrap gap-2 align-items-center">
          <select
            className="form-select"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            style={{ width: 'auto' }}
          >
            {Array.from({ length: 5 }, (_, i) => {
              const d = new Date();
              d.setFullYear(d.getFullYear() - 2 + i);
              const y = d.getFullYear();
              return Array.from({ length: 12 }, (_, mi) => {
                const mm = String(mi + 1).padStart(2, '0');
                return (
                  <option key={`${y}-${mm}`} value={`${y}-${mm}`}>
                    {THAI_MONTHS[mi]} {y + 543}
                  </option>
                );
              });
            })}
          </select>
          <button className="btn btn-outline-secondary" onClick={loadData} disabled={loading}>
            {loading ? '...' : 'รีเฟรช'}
          </button>
          <button className="btn btn-primary" onClick={printSummary}>🖨️ พิมพ์สรุป</button>
        </div>
      </div>

      <div className="mb-3">
        <h5 className="m-0 text-muted">{monthLabel}</h5>
      </div>

      {employees.length === 0 && !loading && (
        <div className="alert alert-info">
          ยังไม่มีพนักงานในระบบ กรุณาเพิ่มพนักงานที่ <button className="btn btn-link p-0" onClick={() => navigate('/admin/users/create')}>จัดการผู้ใช้</button>
        </div>
      )}

      <div className="card shadow-sm border-0">
        <div className="card-body p-0">
          <div className="table-responsive">
            <table className="table table-hover table-sm align-middle mb-0" style={{ fontSize: '13px' }}>
              <thead className="table-light text-center">
                <tr>
                  <th rowSpan={2} className="p-2 border-bottom-2" style={{ minWidth: '140px' }}>ชื่อพนักงาน</th>
                  <th rowSpan={2} className="p-2 border-bottom-2" style={{ minWidth: '90px' }}>ตำแหน่ง</th>
                  <th colSpan={5} className="p-2 border-bottom-2 bg-success bg-opacity-10 small">รายรับ</th>
                  <th colSpan={5} className="p-2 border-bottom-2 bg-danger bg-opacity-10 small">รายการหัก</th>
                  <th rowSpan={2} className="p-2 border-bottom-2" style={{ minWidth: '90px' }}>คงเหลือ</th>
                  <th rowSpan={2} className="p-2 border-bottom-2" style={{ minWidth: '130px' }}>จัดการ</th>
                </tr>
                <tr>
                  <th className="px-1 py-2 border-bottom-2 small">เงินเดือน</th>
                  <th className="px-1 py-2 border-bottom-2 small">ค่าตอบแทน</th>
                  <th className="px-1 py-2 border-bottom-2 small">ค่าล่วงเวลา</th>
                  <th className="px-1 py-2 border-bottom-2 small">อื่นๆ</th>
                  <th className="px-1 py-2 border-bottom-2 small">รวม</th>
                  <th className="px-1 py-2 border-bottom-2 small">ปกส.</th>
                  <th className="px-1 py-2 border-bottom-2 small">ประกัน</th>
                  <th className="px-1 py-2 border-bottom-2 small">ภาษี</th>
                  <th className="px-1 py-2 border-bottom-2 small">อื่นๆ</th>
                  <th className="px-1 py-2 border-bottom-2 small">รวม</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const inc = num(row.values.base_salary) + num(row.values.allowance) + num(row.values.overtime) + num(row.values.other_income);
                  const ded = num(row.values.social_security) + num(row.values.insurance) + num(row.values.tax) + num(row.values.other_deduction);
                  const net = inc - ded;
                  return (
                    <tr key={row.employee.id} className={row.dirty ? 'table-warning' : ''}>
                      <td className="p-2 fw-semibold">{row.employee.name}</td>
                      <td className="p-2 text-muted small">{row.employee.position || row.employee.role}</td>
                      <td className="px-1 py-2">{cellInput(row, 'base_salary')}</td>
                      <td className="px-1 py-2">{cellInput(row, 'allowance')}</td>
                      <td className="px-1 py-2">{cellInput(row, 'overtime')}</td>
                      <td className="px-1 py-2">{cellInput(row, 'other_income')}</td>
                      <td className="px-1 py-2 text-end fw-bold">{fmt(inc)}</td>
                      <td className="px-1 py-2">{cellInput(row, 'social_security')}</td>
                      <td className="px-1 py-2">{cellInput(row, 'insurance')}</td>
                      <td className="px-1 py-2">{cellInput(row, 'tax')}</td>
                      <td className="px-1 py-2">{cellInput(row, 'other_deduction')}</td>
                      <td className="px-1 py-2 text-end fw-bold">{fmt(ded)}</td>
                      <td className="p-2 text-end fw-bold text-success">{fmt(net)}</td>
                      <td className="p-2">
                        <div className="d-flex gap-1" style={{ flexWrap: 'nowrap' }}>
                          <button
                            className="btn btn-sm btn-primary px-2 py-1"
                            style={{ fontSize: '11px' }}
                            onClick={() => saveRow(row)}
                            disabled={row.saving}
                            title="บันทึก"
                          >
                            {row.saving ? '...' : '💾'}
                          </button>
                          <button
                            className="btn btn-sm btn-outline-info px-2 py-1"
                            style={{ fontSize: '11px' }}
                            onClick={() => printCertificate(row.employee.id)}
                            title="พิมพ์หนังสือรับรอง"
                          >
                            รับรอง
                          </button>
                          <button
                            className="btn btn-sm btn-outline-success px-2 py-1"
                            style={{ fontSize: '11px' }}
                            onClick={() => printSlip(row.employee.id)}
                            title="พิมพ์สลิปเงินเดือน"
                          >
                            สลิป
                          </button>
                          {row.record && (
                            <button
                              className="btn btn-sm btn-outline-danger px-2 py-1"
                              style={{ fontSize: '11px' }}
                              onClick={() => deleteRow(row)}
                              title="ลบ"
                            >
                              🗑️
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="table-secondary fw-bold">
                <tr>
                  <td colSpan={2} className="p-2 text-end small">รวมทั้งหมด</td>
                  <td className="px-1 py-2 text-end">{fmt(totals.base_salary)}</td>
                  <td className="px-1 py-2 text-end">{fmt(totals.allowance)}</td>
                  <td className="px-1 py-2 text-end">{fmt(totals.overtime)}</td>
                  <td className="px-1 py-2 text-end">{fmt(totals.other_income)}</td>
                  <td className="px-1 py-2 text-end">{fmt(totalIncome)}</td>
                  <td className="px-1 py-2 text-end">{fmt(totals.social_security)}</td>
                  <td className="px-1 py-2 text-end">{fmt(totals.insurance)}</td>
                  <td className="px-1 py-2 text-end">{fmt(totals.tax)}</td>
                  <td className="px-1 py-2 text-end">{fmt(totals.other_deduction)}</td>
                  <td className="px-1 py-2 text-end">{fmt(totalDeduction)}</td>
                  <td className="p-2 text-end text-success">{fmt(totalNet)}</td>
                  <td className="p-2"></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>

      <div className="text-muted small mt-3">
        * หากไม่มีบันทึกในเดือนนี้ ระบบจะดึงเงินเดือนพื้นฐานของพนักงานมาเป็นค่าเริ่มต้น ให้ตรวจสอบแล้วกดบันทึก
      </div>
    </div>
  );
};
