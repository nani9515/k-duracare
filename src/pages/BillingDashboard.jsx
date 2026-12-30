import React, { useState, useEffect } from 'react';
import { 
  getAllIpdAdmissions, 
  getAllPatients, 
  getAllPayments, 
  getAllInvoices, 
  getBillableItems, 
  calculateAdmissionFinancials, 
  recordPayment, 
  generateInvoice,
  getChargeMaster
} from '../services/billingAndClinicalService';
import InvoiceDocumentModal from '../components/billing/InvoiceDocumentModal';

export default function BillingDashboard() {
  const [admissions, setAdmissions] = useState([]);
  const [patients, setPatients] = useState([]);
  const [payments, setPayments] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [activeTab, setActiveTab] = useState('ACCOUNTS'); // 'ACCOUNTS' | 'INVOICES' | 'PAYMENTS'
  const [searchTerm, setSearchTerm] = useState('');

  // Modals
  const [selectedAdmission, setSelectedAdmission] = useState(null);
  const [isCollectModalOpen, setIsCollectModalOpen] = useState(false);
  const [isLedgerModalOpen, setIsLedgerModalOpen] = useState(false);
  const [ledgerItems, setLedgerItems] = useState([]);

  // Collect Payment Form
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    mode: 'UPI',
    referenceNumber: '',
    notes: 'Inpatient Account Payment',
    type: 'Interim Advance Deposit',
  });

  // Document Modal Preview
  const [documentModalOpen, setDocumentModalOpen] = useState(false);
  const [docModalType, setDocModalType] = useState('IPD_FINAL_BILL');
  const [docModalData, setDocModalData] = useState({});

  const loadData = () => {
    setAdmissions(getAllIpdAdmissions());
    setPatients(getAllPatients());
    setPayments(getAllPayments());
    setInvoices(getAllInvoices());
  };

  useEffect(() => {
    loadData();
    window.addEventListener('kduracare:billing_data_updated', loadData);
    return () => window.removeEventListener('kduracare:billing_data_updated', loadData);
  }, []);

  // Compute aggregated hospital financial KPIs
  let totalHospitalGross = 0;
  let totalHospitalAdvances = 0;
  let totalHospitalDues = 0;
  let aarogyasriPendingClaims = 0;

  admissions.forEach(adm => {
    const fin = calculateAdmissionFinancials(adm.id) || {};
    totalHospitalGross += Number(fin.grossTotal ?? fin.grossCharges ?? 0) || 0;
    totalHospitalAdvances += Number(fin.totalAdvancePaid ?? fin.totalAdvances ?? 0) || 0;
    totalHospitalDues += Number(fin.balanceDue ?? 0) || 0;
    if (adm.billingCategory?.includes('Aarogyasri')) {
      aarogyasriPendingClaims += Number(fin.balanceDue ?? 0) || 0;
    }
  });

  const handleOpenCollect = (admission) => {
    setSelectedAdmission(admission);
    const fin = calculateAdmissionFinancials(admission.id);
    setPaymentForm({
      amount: fin.balanceDue > 0 ? fin.balanceDue : 5000,
      mode: 'UPI',
      referenceNumber: '',
      notes: `Settlement payment for Admission ${admission.admissionNumber}`,
      type: fin.balanceDue > 0 ? 'Balance Settlement Payment' : 'Interim Advance Deposit',
    });
    setIsCollectModalOpen(true);
  };

  const handleConfirmPayment = (e) => {
    e.preventDefault();
    if (!selectedAdmission || !paymentForm.amount) {
      alert('Please enter a valid amount.');
      return;
    }

    try {
      const pmt = recordPayment({
        admissionId: selectedAdmission.id,
        patientId: selectedAdmission.patientId,
        amount: parseFloat(paymentForm.amount) || 0,
        mode: paymentForm.mode,
        referenceNumber: paymentForm.referenceNumber,
        notes: paymentForm.notes,
        type: paymentForm.type,
      });

      const patient = patients.find(p => p.id === selectedAdmission.patientId) || {};
      setDocModalType('PAYMENT_RECEIPT');
      setDocModalData({
        ...pmt,
        patientSnapshot: patient,
        admissionSnapshot: selectedAdmission,
      });
      setIsCollectModalOpen(false);
      setDocumentModalOpen(true);
      loadData();
    } catch (err) {
      alert(`Payment recording failed: ${err.message}`);
    }
  };

  const handleViewLedger = (admission) => {
    setSelectedAdmission(admission);
    const items = getBillableItems(admission.id);
    setLedgerItems(items);
    setIsLedgerModalOpen(true);
  };

  const handleGenerateBill = (admission, type = 'Final') => {
    try {
      const inv = generateInvoice(admission.id, type);
      setDocModalType(type === 'Final' ? 'IPD_FINAL_BILL' : 'IPD_INTERIM_BILL');
      setDocModalData(inv);
      setDocumentModalOpen(true);
      loadData();
    } catch (err) {
      alert(`Bill generation error: ${err.message}`);
    }
  };

  const handlePreviewStoredInvoice = (inv) => {
    setDocModalType(inv.invoiceType === 'Final' ? 'IPD_FINAL_BILL' : 'IPD_INTERIM_BILL');
    setDocModalData(inv);
    setDocumentModalOpen(true);
  };

  const filteredAdmissions = admissions.filter(adm => {
    const patient = patients.find(p => p.id === adm.patientId) || {};
    return (
      (adm.patientName && adm.patientName.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (adm.patientId && adm.patientId.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (adm.admissionNumber && adm.admissionNumber.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (patient.phone && patient.phone.includes(searchTerm))
    );
  });

  return (
    <div className="space-y-6">
      {/* Title & Navigation */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-accent-ink tracking-tight">Billing & Patient Financial Accounts</h1>
          <p className="text-sm text-ink-2">
            Kanaka Durga Hospital Inpatient Ledgers, Advance Collections, Running Interims & Final Tax Invoices
          </p>
        </div>
      </div>

      {/* Financial Health Overview KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-surface p-5 rounded-2xl border border-line shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-ink-3 uppercase tracking-wider">Gross Billed Revenue</p>
            <p className="text-2xl font-bold font-mono text-accent-ink mt-1">₹{(totalHospitalGross || 0).toLocaleString('en-IN')}</p>
            <span className="text-xs text-accent-ink font-medium">Accumulated Inpatient Debits</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-accent-soft flex items-center justify-center text-accent-ink">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-ok/35 bg-ok-soft shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-ok-ink uppercase tracking-wider">Collections Received</p>
            <p className="text-2xl font-bold font-mono text-ok-ink mt-1">₹{(totalHospitalAdvances || 0).toLocaleString('en-IN')}</p>
            <span className="text-xs text-ok-ink font-medium">Cash / UPI / Bank Receipts</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-ok-soft flex items-center justify-center text-ok-ink">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-crit/35 bg-crit-soft shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-crit-ink uppercase tracking-wider">Outstanding Dues</p>
            <p className="text-2xl font-bold font-mono text-crit-ink mt-1">₹{(totalHospitalDues || 0).toLocaleString('en-IN')}</p>
            <span className="text-xs text-crit-ink font-medium">Pending Final Clearance</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-crit-soft flex items-center justify-center text-crit-ink">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-line shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-ink-3 uppercase tracking-wider">Aarogyasri Claims</p>
            <p className="text-2xl font-bold font-mono text-accent-ink mt-1">₹{(aarogyasriPendingClaims || 0).toLocaleString('en-IN')}</p>
            <span className="text-xs text-ink-2 font-medium">AP Govt Pre-Auth Claims</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-accent-soft flex items-center justify-center text-accent-ink">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
        </div>
      </div>

      {/* Tabs Switcher & Search */}
      <div className="bg-surface p-4 rounded-2xl border border-line shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('ACCOUNTS')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'ACCOUNTS'
                ? 'bg-accent text-on-accent shadow-sm'
                : 'bg-well-2 text-ink-2 hover:bg-well-2'
            }`}
          >
            Inpatient Financial Accounts ({admissions.length})
          </button>
          <button
            onClick={() => setActiveTab('INVOICES')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'INVOICES'
                ? 'bg-accent text-on-accent shadow-sm'
                : 'bg-well-2 text-ink-2 hover:bg-well-2'
            }`}
          >
            Generated Tax Invoices ({invoices.length})
          </button>
          <button
            onClick={() => setActiveTab('PAYMENTS')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'PAYMENTS'
                ? 'bg-accent text-on-accent shadow-sm'
                : 'bg-well-2 text-ink-2 hover:bg-well-2'
            }`}
          >
            Collection Receipts ({payments.length})
          </button>
        </div>

        <div className="relative w-full md:w-80">
          <input
            type="text"
            placeholder="Search patient, UHID or admission..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-well border border-line rounded-xl focus:outline-none focus:ring-2 focus:ring-accent/35 text-ink"
          />
          <svg className="w-4 h-4 text-ink-3 absolute left-3 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
      </div>

      {/* Tab 1: Inpatient Accounts Table */}
      {activeTab === 'ACCOUNTS' && (
        <div className="bg-surface rounded-2xl border border-line shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-well text-ink-2 uppercase tracking-wider text-[11px] border-b border-line">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">Patient / Admission</th>
                  <th className="py-3.5 px-4 font-semibold">Ward & Bed</th>
                  <th className="py-3.5 px-4 font-semibold">Billing Category</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Gross Total (₹)</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Advance Paid (₹)</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Balance Due (₹)</th>
                  <th className="py-3.5 px-4 font-semibold text-center">Account Status</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Billing Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredAdmissions.map((adm) => {
                  const patient = patients.find(p => p.id === adm.patientId) || {};
                  const fin = calculateAdmissionFinancials(adm.id);

                  return (
                    <tr key={adm.id} className="hover:bg-well transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-accent-ink text-sm">{adm.patientName || patient.name}</div>
                        <div className="text-ink-2 text-[11px]">
                          UHID: <span className="font-mono text-accent-ink font-semibold">{adm.patientId}</span>
                        </div>
                        <div className="text-[10px] font-mono text-ink-3">IPD: {adm.admissionNumber}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-ink">{adm.ward}</div>
                        <div className="text-ink-2 text-[11px]">Bed #{adm.bedNumber}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold ${
                          adm.billingCategory?.includes('Aarogyasri')
                            ? 'bg-ok-soft text-ok-ink'
                            : adm.billingCategory?.includes('Insurance')
                            ? 'bg-info-soft text-info-ink'
                            : 'bg-well-2 text-ink-2'
                        }`}>
                          {adm.billingCategory || patient.billingCategory || 'General / Cash'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-accent-ink text-xs">
                        ₹{(fin?.grossTotal ?? fin?.grossCharges ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-ok-ink text-xs">
                        ₹{(fin?.totalAdvancePaid ?? fin?.totalAdvances ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-black text-xs">
                        <span className={(fin?.balanceDue || 0) > 0 ? 'text-crit-ink' : 'text-ok-ink'}>
                          ₹{(fin?.balanceDue ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          fin.balanceDue === 0
                            ? 'bg-ok-soft text-ok-ink'
                            : fin.balanceDue > 20000
                            ? 'bg-crit-soft text-crit-ink'
                            : 'bg-warn-soft text-warn-ink'
                        }`}>
                          {fin.balanceDue === 0 ? 'Fully Settled' : adm.status === 'Discharged' ? 'Discharge Unsettled' : 'Running Active'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          <button
                            onClick={() => handleOpenCollect(adm)}
                            className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-ok hover:bg-ok text-white shadow-sm"
                            title="Collect Payment or Advance"
                          >
                            + Collect
                          </button>
                          <button
                            onClick={() => handleViewLedger(adm)}
                            className="px-2 py-1 text-xs font-medium rounded-lg bg-well text-accent-ink hover:bg-accent-soft border border-line"
                            title="View Chronological Ledger"
                          >
                            Ledger
                          </button>
                          <button
                            onClick={() => handleGenerateBill(adm, 'Interim')}
                            className="px-2 py-1 text-xs font-medium rounded-lg bg-well-2 text-ink-2 hover:bg-well-2"
                            title="Generate Interim Running Bill"
                          >
                            Interim
                          </button>
                          <button
                            onClick={() => handleGenerateBill(adm, 'Final')}
                            className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800"
                            title="Generate Final Tax Invoice"
                          >
                            Final Bill
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Generated Tax Invoices */}
      {activeTab === 'INVOICES' && (
        <div className="bg-surface rounded-2xl border border-line shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-well text-ink-2 uppercase tracking-wider text-[11px] border-b border-line">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">Invoice No</th>
                  <th className="py-3.5 px-4 font-semibold">Patient Name / UHID</th>
                  <th className="py-3.5 px-4 font-semibold">Invoice Type</th>
                  <th className="py-3.5 px-4 font-semibold">Generated Date</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Gross Total (₹)</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Grand Total (₹)</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Balance Due (₹)</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {invoices.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="py-8 text-center text-ink-3">
                      No invoices generated yet. Generate an Interim or Final bill from the Inpatient Accounts tab.
                    </td>
                  </tr>
                ) : (
                  invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-well transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-accent-ink">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-accent-ink">{inv.patientName}</div>
                        <div className="text-[10px] font-mono text-ink-3">{inv.patientId}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                          inv.invoiceType === 'Final'
                            ? 'bg-crit-soft text-crit-ink'
                            : 'bg-info-soft text-info-ink'
                        }`}>
                          {inv.invoiceType} Bill
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-ink-2">
                        {new Date(inv.generatedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-ink">
                        ₹{(inv.financials?.grossTotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-accent-ink">
                        ₹{(inv.financials?.grandTotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-black text-crit-ink">
                        ₹{(inv.financials?.balanceDue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => handlePreviewStoredInvoice(inv)}
                          className="px-3 py-1 bg-accent hover:bg-accent text-on-accent font-medium text-xs rounded-lg transition-colors shadow-sm"
                        >
                          View & Download PDF
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Receipts & Payments Table */}
      {activeTab === 'PAYMENTS' && (
        <div className="bg-surface rounded-2xl border border-line shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-well text-ink-2 uppercase tracking-wider text-[11px] border-b border-line">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">Receipt No</th>
                  <th className="py-3.5 px-4 font-semibold">Patient / Admission</th>
                  <th className="py-3.5 px-4 font-semibold">Date & Time</th>
                  <th className="py-3.5 px-4 font-semibold">Mode / Reference</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Amount (₹)</th>
                  <th className="py-3.5 px-4 font-semibold">Category / Notes</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {payments.map((pmt) => {
                  const patient = patients.find(p => p.id === pmt.patientId) || {};
                  return (
                    <tr key={pmt.id} className="hover:bg-well transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-ok-ink">
                        {pmt.receiptNumber}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-accent-ink">{patient.name || pmt.patientId}</div>
                        <div className="text-[10px] font-mono text-ink-3">IPD: {pmt.admissionId}</div>
                      </td>
                      <td className="py-3.5 px-4 text-ink-2">
                        {new Date(pmt.date).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-bold uppercase text-ink">{pmt.mode}</span>
                        {pmt.referenceNumber && (
                          <div className="text-[10px] text-ink-3 font-mono">Ref: {pmt.referenceNumber}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-black text-ok-ink text-sm">
                        ₹{pmt.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3.5 px-4 text-ink-2">
                        <div>{pmt.type}</div>
                        {pmt.notes && <div className="text-[10px] text-ink-3 italic">{pmt.notes}</div>}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => {
                            setDocModalType('PAYMENT_RECEIPT');
                            setDocModalData({
                              ...pmt,
                              patientSnapshot: patient,
                            });
                            setDocumentModalOpen(true);
                          }}
                          className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-well text-accent-ink hover:bg-accent-soft border border-line"
                        >
                          Print Voucher
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Collect Advance / Payment */}
      {isCollectModalOpen && selectedAdmission && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-lg bg-surface rounded-2xl shadow-2xl overflow-hidden p-6 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <div>
                <h3 className="text-base font-bold text-accent-ink">Hospital Cashier Payment Collection</h3>
                <p className="text-ink-2">
                  Patient: <span className="font-semibold text-accent-ink">{selectedAdmission.patientName}</span> ({selectedAdmission.admissionNumber})
                </p>
              </div>
              <button onClick={() => setIsCollectModalOpen(false)} className="text-ink-3 hover:text-ink-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleConfirmPayment} className="mt-4 space-y-3">
              <div>
                <label className="block font-semibold text-ink-2 mb-1">Payment Amount (₹) *</label>
                <input
                  type="number"
                  required
                  value={paymentForm.amount}
                  onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                  className="w-full p-2.5 bg-well border border-line rounded-lg font-mono font-black text-xl text-ok-ink focus:outline-none focus:border-accent/35"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-ink-2 mb-1">Payment Mode *</label>
                  <select
                    value={paymentForm.mode}
                    onChange={(e) => setPaymentForm({ ...paymentForm, mode: e.target.value })}
                    className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                  >
                    <option value="UPI">UPI / Dynamic QR</option>
                    <option value="Cash">Cash at Counter</option>
                    <option value="Credit Card">Credit Card (POS Terminal)</option>
                    <option value="Debit Card">Debit Card</option>
                    <option value="Net Banking">Net Banking / NEFT / RTGS</option>
                    <option value="Aarogyasri Pre-Auth">Aarogyasri Pre-Auth</option>
                    <option value="Insurance TPA Guarantee">Insurance TPA Guarantee</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-ink-2 mb-1">Txn / UTR Reference No.</label>
                  <input
                    type="text"
                    value={paymentForm.referenceNumber}
                    onChange={(e) => setPaymentForm({ ...paymentForm, referenceNumber: e.target.value })}
                    placeholder="e.g. UTR-309192482"
                    className="w-full p-2 bg-well border border-line rounded-lg font-mono text-ink"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Receipt Category</label>
                <select
                  value={paymentForm.type}
                  onChange={(e) => setPaymentForm({ ...paymentForm, type: e.target.value })}
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                >
                  <option value="Interim Advance Deposit">Interim Advance Deposit</option>
                  <option value="Balance Settlement Payment">Balance Settlement Payment</option>
                  <option value="Admission Security Deposit">Admission Security Deposit</option>
                  <option value="Pharmacy Clearance Payment">Pharmacy Clearance Payment</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Notes / Cashier Remarks</label>
                <input
                  type="text"
                  value={paymentForm.notes}
                  onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setIsCollectModalOpen(false)}
                  className="px-4 py-2 border border-line text-ink-2 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-ok hover:bg-ok-soft text-white font-medium rounded-lg shadow-sm"
                >
                  Accept & Print Receipt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Full Chronological Inpatient Ledger */}
      {isLedgerModalOpen && selectedAdmission && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-3xl bg-surface rounded-2xl shadow-2xl overflow-hidden my-6 p-6 md:p-8 text-xs max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-line shrink-0">
              <div>
                <h3 className="text-base font-bold text-accent-ink">
                  Patient Financial Statement & Ledger: {selectedAdmission.patientName}
                </h3>
                <p className="text-ink-2">
                  UHID: <span className="font-mono text-accent-ink font-bold">{selectedAdmission.patientId}</span> • Admission: {selectedAdmission.admissionNumber}
                </p>
              </div>
              <button onClick={() => setIsLedgerModalOpen(false)} className="text-ink-3 hover:text-ink-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="overflow-y-auto py-4 space-y-4">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-well-2 text-ink-2 text-[10px]">
                  <tr>
                    <th className="p-2">Date / Time</th>
                    <th className="p-2">Description</th>
                    <th className="p-2">Category</th>
                    <th className="p-2 text-right">Rate (₹)</th>
                    <th className="p-2 text-center">Qty</th>
                    <th className="p-2 text-right">Debit (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {ledgerItems.map((item, idx) => (
                    <tr key={item.id || idx}>
                      <td className="p-2 text-ink-2 font-mono text-[10px]">
                        {new Date(item?.date || Date.now()).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}
                      </td>
                      <td className="p-2 font-medium text-ink">
                        {item.serviceName}
                        {item.notes && <div className="text-[10px] text-ink-3 italic">{item.notes}</div>}
                      </td>
                      <td className="p-2 text-[10px] text-ink-2">{item.category}</td>
                      <td className="p-2 text-right font-mono text-ink-2">₹{(item?.unitPrice ?? item?.unitRate ?? 0).toLocaleString('en-IN')}</td>
                      <td className="p-2 text-center text-ink-2">{item.quantity || 1}</td>
                      <td className="p-2 text-right font-mono font-bold text-accent-ink">
                        ₹{(item?.totalAmount ?? ((item?.unitPrice || 0) * (item?.quantity || 1)) ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-line flex justify-between items-center shrink-0">
              <div className="text-xs">
                Total Line Items: <span className="font-bold">{ledgerItems.length}</span>
              </div>
              <button
                onClick={() => handleGenerateBill(selectedAdmission, 'Interim')}
                className="px-4 py-2 bg-accent hover:bg-accent text-on-accent font-medium rounded-lg"
              >
                Print Formal Statement
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invoice Modal Preview */}
      <InvoiceDocumentModal
        isOpen={documentModalOpen}
        onClose={() => setDocumentModalOpen(false)}
        documentType={docModalType}
        data={docModalData}
      />
    </div>
  );
}
