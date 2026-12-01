import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, Employee, SalaryRecord } from '@vendia/shared';
import { thaiBahtText } from '../utils/thaiBaht';

const THAI_MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม',
];

const num = (v: string | number | null | undefined): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const fmt = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

interface Shop {
  name: string;
  company_name?: string;
  address: string;
  phone: string;
  tax_id?: string;
  logo_path?: string;
  signature_path?: string;
  authorized_signatory_name?: string;
}

const getImageUrl = (path: string) => {
  const apiUrlRaw = (import.meta as any).env?.VITE_API_URL || 'http://localhost:8000/api';
  const apiUrl = typeof apiUrlRaw === 'string' ? apiUrlRaw : 'http://localhost:8000/api';
  const origin = apiUrl.replace(/\/api\/?$/, '');
  if (path.startsWith('http')) return path;
  let p = path.startsWith('/') ? path : `/${path}`;
  if (p.startsWith('/api/storage/')) p = p.replace(/^\/api\/storage\//, '/storage/');
  if (!p.startsWith('/storage/')) return `${origin}/storage${p}`;
  return `${origin}${p}`;
};

export const PrintSalary = () => {
  const [params] = useSearchParams();
  const mode = params.get('mode') || 'summary'; // summary | certificate | slip
  const month = params.get('month') || '';
  const userId = params.get('user_id') ? Number(params.get('user_id')) : null;
  const dateParam = params.get('date') || '';

  const issueDate = useMemo<string>(() => {
    const d = dateParam ? new Date(dateParam) : new Date();
    return Number.isNaN(d.getTime()) ? new Date().toLocaleDateString('th-TH') : d.toLocaleDateString('th-TH');
  }, [dateParam]);

  const [shop, setShop] = useState<Shop | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [records, setRecords] = useState<SalaryRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const period = month ? `${month}-01` : '';
  const monthLabel = useMemo(() => {
    if (!month) return '';
    const [y, m] = month.split('-').map(Number);
    return `${THAI_MONTHS[m - 1] || ''} ${y + 543}`;
  }, [month]);

  const monthNameOnly = useMemo(() => {
    if (!month) return '';
    const [, m] = month.split('-').map(Number);
    return THAI_MONTHS[m - 1] || '';
  }, [month]);

  const yearBE = useMemo(() => {
    if (!month) return String(new Date().getFullYear() + 543);
    const [y] = month.split('-').map(Number);
    return String(y + 543);
  }, [month]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [shopRes, empRes, salRes] = await Promise.all([
          api.get('/shop'),
          api.get('/salary/employees'),
          period ? api.get('/salary', { params: { period } }) : Promise.resolve({ data: [] }),
        ]);
        setShop(shopRes.data);
        setEmployees(Array.isArray(empRes.data) ? empRes.data : []);
        setRecords(Array.isArray(salRes.data) ? salRes.data : []);
      } finally {
        setLoading(false);
      }
    })();
  }, [period]);

  useEffect(() => {
    if (loading || !shop) return;
    const timer = setTimeout(() => window.print(), 500);
    return () => clearTimeout(timer);
  }, [loading, shop, employees, records]);

  const totalRow = useMemo(() => {
    return records.reduce(
      (acc, r) => {
        acc.base_salary += num(r.base_salary);
        acc.allowance += num(r.allowance);
        acc.overtime += num(r.overtime);
        acc.other_income += num(r.other_income);
        acc.social_security += num(r.social_security);
        acc.insurance += num(r.insurance);
        acc.tax += num(r.tax);
        acc.other_deduction += num(r.other_deduction);
        return acc;
      },
      { base_salary: 0, allowance: 0, overtime: 0, other_income: 0, social_security: 0, insurance: 0, tax: 0, other_deduction: 0 }
    );
  }, [records]);

  const totalIncome = totalRow.base_salary + totalRow.allowance + totalRow.overtime + totalRow.other_income;
  const totalDeduction = totalRow.social_security + totalRow.insurance + totalRow.tax + totalRow.other_deduction;
  const totalNet = totalIncome - totalDeduction;

  const certRecord = userId ? records.find((r) => r.user_id === userId) : null;
  const certEmployee = userId ? employees.find((e) => e.id === userId) : null;

  // For certificate: last 6 months average
  const [certHistory, setCertHistory] = useState<SalaryRecord[]>([]);
  useEffect(() => {
    if (mode !== 'certificate' || !userId) return;
    api.get('/salary', { params: { user_id: userId } }).then((res) => {
      const list: SalaryRecord[] = Array.isArray(res.data) ? res.data : [];
      list.sort((a, b) => (a.period < b.period ? 1 : -1));
      setCertHistory(list.slice(0, 6));
    });
  }, [mode, userId]);

  const avgNet = useMemo(() => {
    if (certHistory.length === 0) return 0;
    const sum = certHistory.reduce((s, r) => s + num(r.net_salary), 0);
    return Math.round(sum / certHistory.length);
  }, [certHistory]);

  if (loading || !shop) {
    return <div className="p-5 text-center">กำลังโหลด...</div>;
  }

  if (mode === 'certificate') {
    if (!certEmployee) return <div className="p-5 text-center text-danger">ไม่พบข้อมูลพนักงาน</div>;
    const net = certRecord ? num(certRecord.net_salary) : 0;
    return (
      <div className="certificate" style={{ maxWidth: '100%', margin: '0 auto', padding: '0 6mm', fontSize: '14px', lineHeight: '1.55', fontFamily: 'Sarabun, sans-serif' }}>
        <style>{getPrintStyles(mode)}</style>

        {/* Header */}
        <div className="text-center mb-3 pb-2" style={{ borderBottom: '3px double #333' }}>
          {shop.logo_path && <img src={getImageUrl(shop.logo_path)} alt="logo" style={{ maxHeight: '55px' }} className="mb-2" />}
          <h4 className="fw-bold mb-0">{shop.company_name || shop.name}</h4>
          <h3 className="fw-bold mt-2 mb-0" style={{ letterSpacing: '1px' }}>หนังสือรับรองเงินเดือน</h3>
          <div className="text-muted mt-1" style={{ fontSize: '12px', letterSpacing: '2px' }}>SALARY CERTIFICATE</div>
        </div>

        {/* Company info + date */}
        <div className="d-flex justify-content-between align-items-start mb-3" style={{ fontSize: '13px' }}>
          <div>
            <div>{shop.address}</div>
            {shop.tax_id && <div>เลขประจำตัวผู้เสียภาษี {shop.tax_id}</div>}
            <div>โทร {shop.phone}</div>
          </div>
          <div className="text-end" style={{ whiteSpace: 'nowrap' }}>
            <div>วันที่ออก {issueDate}</div>
          </div>
        </div>

        {/* Subject */}
        <p className="mb-2">ข้าพเจ้า ขอรับรองว่า</p>

        {/* Employee info */}
        <table className="table table-borderless mb-3" style={{ fontSize: '14px' }}>
          <tbody>
            <tr><td className="fw-bold" style={{ width: '180px', padding: '4px 0' }}>ชื่อ – นามสกุล</td><td style={{ padding: '4px 0' }}>{certEmployee.name}</td></tr>
            {certEmployee.id_card && <tr><td className="fw-bold" style={{ padding: '4px 0' }}>เลขประจำตัวประชาชน</td><td style={{ padding: '4px 0' }}>{certEmployee.id_card}</td></tr>}
            <tr><td className="fw-bold" style={{ padding: '4px 0' }}>ตำแหน่ง</td><td style={{ padding: '4px 0' }}>{certEmployee.position || certEmployee.role}</td></tr>
            {certEmployee.start_date && (
              <tr><td className="fw-bold" style={{ padding: '4px 0' }}>วันที่เริ่มทำงาน</td><td style={{ padding: '4px 0' }}>{new Date(certEmployee.start_date).toLocaleDateString('th-TH')}</td></tr>
            )}
          </tbody>
        </table>

        <p className="mb-2">
          เป็นพนักงานของ {shop.company_name || shop.name} และได้รับเงินเดือนดังนี้
        </p>

        {/* Salary breakdown */}
        {certRecord ? (
          <div className="mb-3">
            <div className="fw-bold mb-1">ประจำเดือน {monthLabel}</div>
            <table className="table table-bordered table-sm mb-2" style={{ fontSize: '13px' }}>
              <thead className="table-light">
                <tr>
                  <th style={{ width: '60%' }}>รายการ</th>
                  <th style={{ width: '40%' }} className="text-end">จำนวน (บาท)</th>
                </tr>
              </thead>
              <tbody>
                <tr><td>เงินเดือน</td><td className="text-end">{fmt(num(certRecord.base_salary))}</td></tr>
                {num(certRecord.allowance) > 0 && <tr><td>ค่าตอบแทน</td><td className="text-end">{fmt(num(certRecord.allowance))}</td></tr>}
                {num(certRecord.overtime) > 0 && <tr><td>ค่าล่วงเวลา</td><td className="text-end">{fmt(num(certRecord.overtime))}</td></tr>}
                {num(certRecord.other_income) > 0 && <tr><td>อื่นๆ</td><td className="text-end">{fmt(num(certRecord.other_income))}</td></tr>}
                <tr className="fw-bold"><td>รวมรายรับ</td><td className="text-end">{fmt(num(certRecord.total_income))}</td></tr>
                {num(certRecord.social_security) > 0 && <tr><td className="text-danger">หัก ประกันสังคม</td><td className="text-end text-danger">-{fmt(num(certRecord.social_security))}</td></tr>}
                {num(certRecord.tax) > 0 && <tr><td className="text-danger">หัก ภาษี</td><td className="text-end text-danger">-{fmt(num(certRecord.tax))}</td></tr>}
                {num(certRecord.other_deduction) > 0 && <tr><td className="text-danger">หัก อื่นๆ</td><td className="text-end text-danger">-{fmt(num(certRecord.other_deduction))}</td></tr>}
                <tr className="table-success fw-bold"><td>รายได้สุทธิ</td><td className="text-end">{fmt(net)}</td></tr>
              </tbody>
            </table>
            <div className="text-center fw-bold" style={{ fontSize: '13px' }}>({thaiBahtText(net)}บาทถ้วน)</div>
          </div>
        ) : null}

        {/* Average salary note */}
        {avgNet > 0 && (
          <div className="mb-3 p-2" style={{ border: '1px solid #c3e6cb', backgroundColor: '#d4edda', borderRadius: '6px', fontSize: '13px' }}>
            <div className="fw-bold">เงินเดือนเฉลี่ย 6 เดือนล่าสุด: {fmt(avgNet)} บาท</div>
            {certHistory.length > 0 && (
              <div className="small mt-1">
                จากบันทึก {certHistory.length} เดือน: {certHistory.map((r) => fmt(num(r.net_salary))).join(' + ')}
              </div>
            )}
          </div>
        )}

        <p className="mb-3" style={{ textAlign: 'justify', fontSize: '13px' }}>
          จึงเขียนหนังสือรับรองนี้ขึ้นมา เพื่อใช้ยื่นประกอบการขอกู้เงิน / เปิดบัญชี / {shop.company_name || shop.name} จะไม่รับผิดชอบต่อการใช้งานเอกสารนี้ในทางอื่นใด
        </p>

        {/* Signatures */}
        <div className="row mt-3">
          <div className="col-6 text-center">
            <div style={{ height: '55px' }}>
              {shop.signature_path && <img src={getImageUrl(shop.signature_path)} alt="sign" style={{ maxHeight: '50px' }} />}
            </div>
            <div style={{ borderTop: '1px solid #333', width: '70%', margin: '0 auto', paddingTop: '4px', fontSize: '13px' }}>
              <div className="fw-bold">ผู้จัดทำ</div>
              <div>{shop.authorized_signatory_name || '................................'}</div>
              <div className="text-muted">{shop.company_name || shop.name}</div>
              <div className="mt-1">วันที่ {issueDate}</div>
            </div>
          </div>
          <div className="col-6 text-center">
            <div style={{ height: '55px' }}>
              {shop.signature_path && <img src={getImageUrl(shop.signature_path)} alt="sign" style={{ maxHeight: '50px' }} />}
            </div>
            <div style={{ borderTop: '1px solid #333', width: '70%', margin: '0 auto', paddingTop: '4px', fontSize: '13px' }}>
              <div className="fw-bold">ผู้อนุมัติ</div>
              <div>{shop.authorized_signatory_name || '................................'}</div>
              <div className="text-muted">{shop.company_name || shop.name}</div>
              <div className="mt-1">วันที่ {issueDate}</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Slip mode (per employee)
  if (mode === 'slip') {
    if (!certEmployee) return <div className="p-5 text-center text-danger">ไม่พบข้อมูลพนักงาน</div>;
    const slipRecord = certRecord;
    const net = slipRecord ? num(slipRecord.net_salary) : 0;
    return (
      <div className="slip" style={{ maxWidth: '100%', margin: '0 auto', padding: '0 6mm', fontSize: '14px', lineHeight: '1.6', fontFamily: 'Sarabun, sans-serif' }}>
        <style>{getPrintStyles(mode)}</style>

        {/* Header */}
        <div className="text-center mb-3 pb-2" style={{ borderBottom: '2px solid #333' }}>
          {shop.logo_path && <img src={getImageUrl(shop.logo_path)} alt="logo" style={{ maxHeight: '50px' }} className="mb-1" />}
          <h5 className="fw-bold mb-0">{shop.company_name || shop.name}</h5>
          <h4 className="fw-bold mt-1 mb-0" style={{ letterSpacing: '1px' }}>สลิปเงินเดือน</h4>
          <div className="text-muted" style={{ fontSize: '11px', letterSpacing: '2px' }}>PAY SLIP</div>
        </div>

        {/* Employee info */}
        <div className="d-flex justify-content-between mb-3" style={{ fontSize: '13px' }}>
          <div>
            <div><span className="fw-bold">ชื่อ – นามสกุล:</span> {certEmployee.name}</div>
            {certEmployee.id_card && <div><span className="fw-bold">เลขประจำตัวประชาชน:</span> {certEmployee.id_card}</div>}
            <div><span className="fw-bold">ตำแหน่ง:</span> {certEmployee.position || certEmployee.role}</div>
          </div>
          <div className="text-end" style={{ whiteSpace: 'nowrap' }}>
            <div><span className="fw-bold">ประจำเดือน:</span> {monthLabel}</div>
            <div><span className="fw-bold">วันที่ออก:</span> {issueDate}</div>
          </div>
        </div>

        {/* Salary breakdown */}
        {slipRecord ? (
          <>
            <table className="table table-bordered table-sm mb-2" style={{ fontSize: '13px' }}>
              <thead className="table-light text-center">
                <tr>
                  <th style={{ width: '50%' }}>รายการ</th>
                  <th style={{ width: '25%' }} className="text-end">จำนวน (บาท)</th>
                  <th style={{ width: '25%' }} className="text-end">หมายเหตุ</th>
                </tr>
              </thead>
              <tbody>
                <tr><td>เงินเดือน</td><td className="text-end">{fmt(num(slipRecord.base_salary))}</td><td></td></tr>
                {num(slipRecord.allowance) > 0 && <tr><td>ค่าตอบแทน</td><td className="text-end">{fmt(num(slipRecord.allowance))}</td><td></td></tr>}
                {num(slipRecord.overtime) > 0 && <tr><td>ค่าล่วงเวลา</td><td className="text-end">{fmt(num(slipRecord.overtime))}</td><td></td></tr>}
                {num(slipRecord.other_income) > 0 && <tr><td>อื่นๆ</td><td className="text-end">{fmt(num(slipRecord.other_income))}</td><td></td></tr>}
                <tr className="fw-bold"><td>รวมรายรับ</td><td className="text-end">{fmt(num(slipRecord.total_income))}</td><td></td></tr>
                {num(slipRecord.social_security) > 0 && <tr><td className="text-danger">หัก ประกันสังคม</td><td className="text-end text-danger">-{fmt(num(slipRecord.social_security))}</td><td></td></tr>}
                {num(slipRecord.insurance) > 0 && <tr><td className="text-danger">หัก เงินประกัน</td><td className="text-end text-danger">-{fmt(num(slipRecord.insurance))}</td><td></td></tr>}
                {num(slipRecord.tax) > 0 && <tr><td className="text-danger">หัก ภาษี</td><td className="text-end text-danger">-{fmt(num(slipRecord.tax))}</td><td></td></tr>}
                {num(slipRecord.other_deduction) > 0 && <tr><td className="text-danger">หัก อื่นๆ</td><td className="text-end text-danger">-{fmt(num(slipRecord.other_deduction))}</td><td></td></tr>}
                <tr className="table-success fw-bold"><td>รายได้สุทธิ</td><td className="text-end">{fmt(net)}</td><td></td></tr>
              </tbody>
            </table>
            <div className="text-center fw-bold mb-3" style={{ fontSize: '13px' }}>({thaiBahtText(net)}บาทถ้วน)</div>
          </>
        ) : (
          <div className="text-center text-danger mb-3">ไม่พบบันทึกเงินเดือนของเดือนนี้</div>
        )}

        {/* Signatures */}
        <div className="row mt-4">
          <div className="col-6 text-center">
            <div style={{ height: '50px' }}>
              {shop.signature_path && <img src={getImageUrl(shop.signature_path)} alt="sign" style={{ maxHeight: '45px' }} />}
            </div>
            <div style={{ borderTop: '1px solid #333', width: '70%', margin: '0 auto', paddingTop: '6px', fontSize: '12px' }}>
              <div className="fw-bold">ผู้จัดทำ</div>
              <div>{shop.authorized_signatory_name || '................................'}</div>
              <div className="text-muted">{shop.company_name || shop.name}</div>
              <div className="mt-2">วันที่ {issueDate}</div>
            </div>
          </div>
          <div className="col-6 text-center">
            <div style={{ height: '50px' }}>
              {shop.signature_path && <img src={getImageUrl(shop.signature_path)} alt="sign" style={{ maxHeight: '45px' }} />}
            </div>
            <div style={{ borderTop: '1px solid #333', width: '70%', margin: '0 auto', paddingTop: '6px', fontSize: '12px' }}>
              <div className="fw-bold">ผู้อนุมัติ</div>
              <div>{shop.authorized_signatory_name || '................................'}</div>
              <div className="text-muted">{shop.company_name || shop.name}</div>
              <div className="mt-2">วันที่ {issueDate}</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Summary mode
  return (
    <div className="p-3" style={{ maxWidth: '100%', fontSize: '11px' }}>
      <style>{getPrintStyles(mode)}</style>
      <div className="text-center mb-2">
        <h4 className="fw-bold mb-1">{shop.company_name || shop.name}</h4>
        <h5 className="fw-bold mb-1">ใบสรุปเงินเดือน</h5>
        <div className="text-center" style={{ fontSize: '11px' }}>
          <span>เดือน {monthNameOnly} ปี {yearBE}</span>
        </div>
      </div>

      <div className="table-responsive">
        <table className="table table-bordered align-middle salary-summary-table">
          <thead className="text-center">
            <tr>
              <th rowSpan={2} style={{ width: '3%' }}>ลำดับ</th>
              <th rowSpan={2} style={{ width: '12%' }}>ชื่อพนักงาน</th>
              <th rowSpan={2} style={{ width: '10%' }}>เลขประจำตัว<br />ประชาชน</th>
              <th rowSpan={2} style={{ width: '7%' }}>ตำแหน่ง</th>
              <th colSpan={5} className="bg-success bg-opacity-25">รายรับ</th>
              <th rowSpan={2} style={{ width: '8%' }}>รวมรายรับ</th>
              <th colSpan={5} className="bg-danger bg-opacity-25">รายการหัก</th>
              <th rowSpan={2} style={{ width: '8%' }}>รวมรายจ่าย</th>
              <th rowSpan={2} style={{ width: '8%' }}>คงเหลือ<br />รายรับ</th>
              <th rowSpan={2} style={{ width: '7%' }}>หมายเหตุ</th>
            </tr>
            <tr>
              <th style={{ width: '7%' }}>เงินเดือน</th>
              <th style={{ width: '6%' }}>ค่าตอบแทน</th>
              <th style={{ width: '6%' }}>ค่าล่วงเวลา</th>
              <th style={{ width: '5%' }}>อื่นๆ</th>
              <th style={{ width: '7%' }}>รวม</th>
              <th style={{ width: '5%' }}>ปกส.</th>
              <th style={{ width: '6%' }}>เงินประกัน</th>
              <th style={{ width: '6%' }}>ภาษีหัก<br />ณ ที่จ่าย</th>
              <th style={{ width: '5%' }}>อื่นๆ</th>
              <th style={{ width: '6%' }}>รวม</th>
            </tr>
          </thead>
          <tbody>
            {records.map((r, i) => {
              const inc = num(r.base_salary) + num(r.allowance) + num(r.overtime) + num(r.other_income);
              const ded = num(r.social_security) + num(r.insurance) + num(r.tax) + num(r.other_deduction);
              const net = inc - ded;
              const emp = employees.find((e) => e.id === r.user_id);
              return (
                <tr key={r.id}>
                  <td className="text-center">{i + 1}</td>
                  <td className="fw-semibold">{r.user?.name || emp?.name || ''}</td>
                  <td className="text-center">{r.user?.id_card || emp?.id_card || ''}</td>
                  <td className="text-center">{r.user?.position || emp?.position || r.user?.role || ''}</td>
                  <td className="text-end">{fmt(num(r.base_salary))}</td>
                  <td className="text-end">{num(r.allowance) ? fmt(num(r.allowance)) : '-'}</td>
                  <td className="text-end">{num(r.overtime) ? fmt(num(r.overtime)) : '-'}</td>
                  <td className="text-end">{num(r.other_income) ? fmt(num(r.other_income)) : '-'}</td>
                  <td className="text-end fw-bold">{fmt(inc)}</td>
                  <td className="text-end fw-bold">{fmt(inc)}</td>
                  <td className="text-end">{num(r.social_security) ? fmt(num(r.social_security)) : '-'}</td>
                  <td className="text-end">{num(r.insurance) ? fmt(num(r.insurance)) : '-'}</td>
                  <td className="text-end">{num(r.tax) ? fmt(num(r.tax)) : '-'}</td>
                  <td className="text-end">{num(r.other_deduction) ? fmt(num(r.other_deduction)) : '-'}</td>
                  <td className="text-end fw-bold">{fmt(ded)}</td>
                  <td className="text-end fw-bold">{fmt(ded)}</td>
                  <td className="text-end fw-bold text-success">{fmt(net)}</td>
                  <td>{r.notes || ''}</td>
                </tr>
              );
            })}
            {records.length === 0 && (
              <tr><td colSpan={18} className="text-center text-muted py-3">ไม่มีบันทึกเงินเดือนในเดือนนี้</td></tr>
            )}
          </tbody>
          <tfoot className="fw-bold">
            <tr>
              <td colSpan={4} className="text-end">รวม</td>
              <td className="text-end">{fmt(totalRow.base_salary)}</td>
              <td className="text-end">{totalRow.allowance ? fmt(totalRow.allowance) : '-'}</td>
              <td className="text-end">{totalRow.overtime ? fmt(totalRow.overtime) : '-'}</td>
              <td className="text-end">{totalRow.other_income ? fmt(totalRow.other_income) : '-'}</td>
              <td className="text-end">{fmt(totalIncome)}</td>
              <td className="text-end">{fmt(totalIncome)}</td>
              <td className="text-end">{totalRow.social_security ? fmt(totalRow.social_security) : '-'}</td>
              <td className="text-end">{totalRow.insurance ? fmt(totalRow.insurance) : '-'}</td>
              <td className="text-end">{totalRow.tax ? fmt(totalRow.tax) : '-'}</td>
              <td className="text-end">{totalRow.other_deduction ? fmt(totalRow.other_deduction) : '-'}</td>
              <td className="text-end">{fmt(totalDeduction)}</td>
              <td className="text-end">{fmt(totalDeduction)}</td>
              <td className="text-end text-success">{fmt(totalNet)}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="text-muted small mt-2 mb-3">* เงินเดือนง่ายทุกวันขึ้นเดือน ของทุกเดือน</div>

      <div className="row mt-4">
        <div className="col-6 text-center">
          <div style={{ height: '50px' }}>
            {shop.signature_path && <img src={getImageUrl(shop.signature_path)} alt="sign" style={{ maxHeight: '50px' }} />}
          </div>
          <div className="border-top w-50 mx-auto pt-1">
            <div className="fw-bold">ผู้จัดทำ</div>
            <div>{shop.authorized_signatory_name || '................................'}</div>
            <div className="text-muted small">{shop.company_name || shop.name}</div>
            <div className="mt-3">วันที่ {issueDate}</div>
          </div>
        </div>
        <div className="col-6 text-center">
          <div style={{ height: '50px' }}>
            {shop.signature_path && <img src={getImageUrl(shop.signature_path)} alt="sign" style={{ maxHeight: '50px' }} />}
          </div>
          <div className="border-top w-50 mx-auto pt-1">
            <div className="fw-bold">ผู้อนุมัติ</div>
            <div>{shop.authorized_signatory_name || '................................'}</div>
            <div className="text-muted small">{shop.company_name || shop.name}</div>
            <div className="mt-3">วันที่ {issueDate}</div>
          </div>
        </div>
      </div>
    </div>
  );
};

const basePrintStyles = `
@page { margin: 12mm; }
@media print {
  html, body { background: #fff !important; margin: 0; padding: 0; }
  .btn, .d-print-none { display: none !important; }
  body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .salary-summary-table { font-size: 10px; width: 100%; border-collapse: collapse; }
  .salary-summary-table th, .salary-summary-table td { padding: 3px 4px; border: 1px solid #333; white-space: nowrap; }
  .salary-summary-table thead th { background-color: #d4edda; font-weight: 600; text-align: center; vertical-align: middle; }
  .salary-summary-table tbody td { vertical-align: middle; }
  .salary-summary-table tfoot td { background-color: #e9ecef; }
}
@media screen {
  .salary-summary-table { font-size: 11px; }
  .salary-summary-table th, .salary-summary-table td { padding: 4px 5px; }
}
`;

const getPrintStyles = (mode: string) => {
  const orientation = mode === 'summary' ? 'landscape' : 'portrait';
  const margin = mode === 'summary' ? '8mm' : mode === 'certificate' ? '15mm' : '15mm';
  return `@page { size: A4 ${orientation}; margin: ${margin}; }\n${basePrintStyles}`;
};
