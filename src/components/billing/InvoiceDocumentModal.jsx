import React, { useRef } from 'react';
import { exportElementToPdf, printElement } from '../../utils/pdfGenerator';
import { useHospitalConfig } from '../../context/HospitalConfigContext';
import { getAllBillTemplates } from '../../services/billingAndClinicalService';

export default function InvoiceDocumentModal({ isOpen, onClose, documentType = 'IPD_FINAL_BILL', data = {} }) {
  const printRef = useRef(null);
  const { config } = useHospitalConfig();

  if (!isOpen || !data) return null;

  // What the template designer saved decides what this page prints.
  const all = getAllBillTemplates();
  const template = all.find((t) => (documentType === 'OPD_RECEIPT' ? /OPD/ : /IPD/).test(t.type)) || all[0] || {};
  const isBill = /BILL|RECEIPT/.test(documentType);
  const hospitalName = config?.hospital?.name || 'Kanaka Durga Hospital';
  const hospitalSubtitle = config?.hospital?.tagline || 'A Unit of Dr K B Chowdary Healthcare Providers';
  const hospitalAddress = config?.hospital?.address || 'Door No. 12-34/5, Hospital Road, Near Clock Tower, Guntur - 522001, Andhra Pradesh';
  const hospitalPhone = config?.hospital?.phone || '+91 863 2234567 / +91 98480 12345';
  const hospitalEmail = config?.hospital?.email || 'billing@kanakadurgahospital.com';
  const gstin = config?.billing?.gstin || '37AAAAK9988D1Z5';
  const cin = config?.billing?.cin || 'U85110AP2014PTC093412';

  const handleDownloadPdf = () => {
    const filename = `${documentType.toLowerCase().replace(/_/g, '-')}-${data.id || data.invoiceNumber || data.receiptNumber || 'doc'}.pdf`;
    exportElementToPdf(printRef.current, filename, { scale: 2 });
  };

  const handlePrint = () => {
    printElement(printRef.current);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl overflow-hidden my-8 flex flex-col max-h-[92vh]">
        {/* Header toolbar */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white shrink-0">
          <div className="flex items-center space-x-3">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="font-semibold text-sm tracking-wide">
              {documentType.replace(/_/g, ' ')} PREVIEW
            </span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-teal-300 border border-slate-700">
              {data.id || data.invoiceNumber || data.receiptNumber || 'DOC-GEN'}
            </span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={handleDownloadPdf}
              className="inline-flex items-center px-3.5 py-1.5 text-xs font-medium rounded-lg bg-teal-600 hover:bg-teal-500 text-white transition-colors shadow-sm"
              title="Download high-resolution PDF"
            >
              <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              Download PDF
            </button>
            <button
              onClick={handlePrint}
              className="inline-flex items-center px-3.5 py-1.5 text-xs font-medium rounded-lg bg-slate-700 hover:bg-slate-600 text-white transition-colors"
              title="Print document"
            >
              <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
              </svg>
              Print
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              title="Close modal"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Scrollable Printable Document Body */}
        <div className="overflow-y-auto p-6 md:p-10 bg-slate-100 flex justify-center">
          <div
            ref={printRef}
            id="printable-hospital-document"
            className="w-full max-w-[210mm] bg-white text-[#101828] shadow-md p-8 md:p-12 text-xs border border-[#E5EAF0]"
            style={{ minHeight: '297mm' }}
          >
            {/* Hospital Header Banner */}
            <div className="border-b-2 border-teal-800 pb-5 mb-6">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="text-2xl font-semibold tracking-tight text-[#14313A] uppercase">
                      {hospitalName}
                    </span>
                    {template.showNabhBadge && <span className="text-xs uppercase font-bold bg-teal-100 text-[#14313A] px-2 py-0.5 rounded border border-teal-300">
                      NABH Accredited
                    </span>}
                  </div>
                  <p className="text-xs font-semibold text-[#2A2A33] italic tracking-wide mt-0.5">
                    {hospitalSubtitle}
                  </p>
                  <p className="text-xs text-[#2A2A33] mt-1 max-w-lg leading-tight">
                    {hospitalAddress}
                  </p>
                  <p className="text-xs text-[#2A2A33] mt-0.5">
                    Phone: <span className="font-medium text-slate-700">{hospitalPhone}</span> | Email: <span className="font-medium text-slate-700">{hospitalEmail}</span>
                  </p>
                </div>
                <div className="text-right">
                  <div className="inline-block bg-teal-900 text-white font-bold text-xs uppercase px-3 py-1 rounded">
                    {documentType === 'IPD_FINAL_BILL' ? 'TAX INVOICE / FINAL BILL' :
                     documentType === 'IPD_INTERIM_BILL' ? 'INTERIM CUM RUNNING BILL' :
                     documentType === 'OPD_RECEIPT' ? 'OPD CONSULTATION & RX BILL' :
                     documentType === 'PAYMENT_RECEIPT' ? 'ADVANCE PAYMENT RECEIPT' :
                     documentType === 'DISCHARGE_SUMMARY' ? 'CLINICAL DISCHARGE SUMMARY' :
                     documentType === 'GATE_PASS' ? 'HOSPITAL EXIT GATE PASS' : 'STATEMENT'}
                  </div>
                  <div className="mt-2 text-xs text-[#2A2A33] space-y-0.5">
                    {template.showGstin && <><div>GSTIN: <span className="font-mono font-semibold text-slate-700">{gstin}</span></div>
                    <div>CIN: <span className="font-mono text-slate-700">{cin}</span></div></>}
                    <div>Date: <span className="font-semibold text-slate-700">{new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span></div>
                  </div>
                </div>
              </div>
            </div>

            {/* Document Specific Body */}
            {documentType === 'PAYMENT_RECEIPT' ? (
              <PaymentReceiptView data={data} />
            ) : documentType === 'OPD_RECEIPT' ? (
              <OpdReceiptView data={data} />
            ) : documentType === 'DISCHARGE_SUMMARY' ? (
              <DischargeSummaryView data={data} />
            ) : documentType === 'GATE_PASS' ? (
              <GatePassView data={data} />
            ) : (
              <InvoiceBillView data={data} template={template} />
            )}

            {/* Footer Signatures & Terms */}
            <div className="mt-12 pt-6 border-t border-[#E5EAF0]">
              {template.showSignatures && <div className="grid grid-cols-3 gap-6 text-center text-xs text-[#2A2A33] pt-8">
                <div>
                  <div className="border-t border-slate-400 pt-1.5 font-medium text-slate-700">Patient / Attendant Signature</div>
                  <div className="text-xs text-slate-400">Received original copy with thanks</div>
                </div>
                <div>
                  <div className="border-t border-slate-400 pt-1.5 font-medium text-slate-700">Billing Executive / Cashier</div>
                  <div className="text-xs text-slate-400">Verified and Accounted</div>
                </div>
                <div>
                  <div className="border-t border-teal-800 pt-1.5 font-bold text-[#14313A] uppercase">For Kanaka Durga Hospital</div>
                  <div className="text-xs text-slate-400">Authorized Signatory / Medical Superintendent</div>
                </div>
              </div>}

              <div className="mt-6 text-xs text-slate-500 text-center border-t border-slate-100 pt-3">
                {isBill && template.termsAndConditions && <p className="mb-3 whitespace-pre-line text-left leading-snug">{template.termsAndConditions}</p>}
                This is a computer-generated tax invoice under GST Rules. 24x7 Emergency Contact: +91 863 2234567. Website: www.kanakadurgahospital.com
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// Sub-Views for Documents
// -------------------------------------------------------------

function InvoiceBillView({ data, template }) {
  const patient = data.patientSnapshot || data.patient || {};
  const admission = data.admissionSnapshot || data.admission || {};
  const items = data.lineItems || data.items || [];
  const totals = data.financials || {
    grossTotal: data.grossTotal || 0,
    discountAmount: data.discountAmount || 0,
    netTaxable: data.netTaxable || (data.grossTotal || 0) - (data.discountAmount || 0),
    cgstAmount: data.cgstAmount || 0,
    sgstAmount: data.sgstAmount || 0,
    totalTax: data.totalTax || 0,
    grandTotal: data.grandTotal || 0,
    totalAdvancePaid: data.totalAdvancePaid || 0,
    balanceDue: data.balanceDue || 0,
  };

  return (
    <div>
      {/* Patient & Admission Info Box */}
      <div className="grid grid-cols-2 gap-4 bg-[#F5FAFA] p-4 rounded-lg border border-[#E5EAF0] mb-6 text-xs">
        <div>
          <div className="font-bold text-teal-950 uppercase mb-2 border-b border-[#E5EAF0] pb-1">Patient Details</div>
          <div className="grid grid-cols-3 gap-y-1">
            <span className="text-[#2A2A33]">UHID / Patient ID:</span>
            <span className="col-span-2 font-mono font-bold text-[#101828]">{patient.id || patient.patientId || 'N/A'}</span>

            <span className="text-[#2A2A33]">Patient Name:</span>
            <span className="col-span-2 font-bold text-[#101828]">{patient.name || patient.patientName || 'N/A'}</span>

            <span className="text-[#2A2A33]">Age / Gender:</span>
            <span className="col-span-2 text-slate-700">{patient.age} Yrs / {patient.gender}</span>

            <span className="text-[#2A2A33]">Contact / City:</span>
            <span className="col-span-2 text-slate-700">{patient.phone || patient.contactNumber || 'N/A'} • {patient.city || 'Guntur'}</span>

            <span className="text-[#2A2A33]">Category:</span>
            <span className="col-span-2 font-semibold text-[#14313A] uppercase">{patient.billingCategory || patient.category || 'General / Cash'}</span>
          </div>
        </div>

        <div>
          <div className="font-bold text-teal-950 uppercase mb-2 border-b border-[#E5EAF0] pb-1">Admission Details</div>
          <div className="grid grid-cols-3 gap-y-1">
            <span className="text-[#2A2A33]">Admission No (IPD):</span>
            <span className="col-span-2 font-mono font-bold text-[#101828]">{admission.admissionNumber || admission.id || 'N/A'}</span>

            <span className="text-[#2A2A33]">Admission Date:</span>
            <span className="col-span-2 text-slate-700">{admission.admissionDate ? new Date(admission.admissionDate).toLocaleString('en-IN') : 'N/A'}</span>

            <span className="text-[#2A2A33]">Ward & Bed:</span>
            <span className="col-span-2 font-semibold text-[#101828]">{admission.ward || 'General'} - Bed {admission.bedNumber || 'N/A'}</span>

            <span className="text-[#2A2A33]">Attending Doctor:</span>
            <span className="col-span-2 font-semibold text-[#14313A]">{admission.attendingDoctor || 'Consultant On-Duty'}</span>

            <span className="text-[#2A2A33]">Diagnosis:</span>
            <span className="col-span-2 text-slate-700">{admission.provisionalDiagnosis || 'Clinical Assessment'}</span>
          </div>
        </div>
      </div>

      {/* Bill Items Table */}
      <table className="w-full mb-6 border-collapse">
        <thead>
          <tr className="bg-slate-100 text-slate-700 text-left border-y border-slate-300">
            <th className="py-2 px-2 text-center w-8">#</th>
            <th className="py-2 px-3">Service / Procedure / Medicine Description</th>
            {template.showCategoryColumn && <th className="py-2 px-2 text-center">Category</th>}
            <th className="py-2 px-2 text-right">Unit Rate (₹)</th>
            <th className="py-2 px-2 text-center">Qty</th>
            {template.showTaxBreakup && <th className="py-2 px-2 text-right">GST %</th>}
            <th className="py-2 px-3 text-right">Total (₹)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EAECF0]">
          {items.map((item, index) => {
            const unitRate = Number(item.unitPrice ?? item.unitRate ?? 0);
            const qty = Number(item.quantity) || 1;
            const total = Number(item.totalAmount ?? (unitRate * qty));
            return (
              <tr key={item.id || index} className="hover:bg-[#F5FAFA]">
                <td className="py-2 px-2 text-center text-slate-400">{index + 1}</td>
                <td className="py-2 px-3 font-medium text-[#101828]">
                  {item.serviceName || item.name}
                  {item.notes && <span className="block text-xs text-slate-400 italic">{item.notes}</span>}
                </td>
                {template.showCategoryColumn && <td className="py-2 px-2 text-center text-xs text-[#2A2A33]">{item.category}</td>}
                <td className="py-2 px-2 text-right font-mono text-slate-700">₹{(unitRate || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                <td className="py-2 px-2 text-center text-slate-700">{qty}</td>
                {template.showTaxBreakup && <td className="py-2 px-2 text-right text-[#2A2A33]">{item.gstRate || 0}%</td>}
                <td className="py-2 px-3 text-right font-mono font-semibold text-[#1F2D3D]">₹{(total || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Financial Calculations Summary Box */}
      <div className="grid grid-cols-2 gap-6 items-start">
        <div className="bg-teal-50/50 p-4 rounded-lg border border-teal-100 text-xs">
          <div className="font-bold text-[#14313A] mb-2">Payment Details & Bank Info</div>
          {template.showBankDetails && <>
          <p className="text-[#2A2A33] mb-2">Payments can be settled via Cash, UPI QR, Debit/Credit Card or Net Banking:</p>
          <div className="text-xs space-y-1 font-mono text-slate-700">
            <div>Bank: <span className="font-semibold">{template.bankDetails?.bankName || 'State Bank of India'}</span></div>
            <div>A/C Name: <span className="font-semibold">{template.bankDetails?.accountName || 'Kanaka Durga Hospital'}</span></div>
            <div>A/C No: <span className="font-semibold">{template.bankDetails?.accountNumber || '39482019348'}</span></div>
            <div>IFSC Code: <span className="font-semibold">{template.bankDetails?.ifscCode || 'SBIN0001234'}</span></div>
            <div>UPI ID: <span className="font-semibold">{template.bankDetails?.upiId || 'kanakadurgahosp@sbi'}</span></div>
          </div>
          </>}
          {(totals?.balanceDue || 0) > 0 && (
            <div className="mt-3 p-2 bg-amber-50 border border-amber-200 rounded text-amber-800 text-xs">
              <strong>Note:</strong> Outstanding balance of ₹{(totals?.balanceDue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })} must be cleared before patient exit clearance.
            </div>
          )}
        </div>

        <div className="bg-[#F5FAFA] p-4 rounded-lg border border-[#E5EAF0] space-y-2 text-xs">
          <div className="flex justify-between text-[#2A2A33]">
            <span>Sub-Total / Gross Amount:</span>
            <span className="font-mono font-medium">₹{(totals?.grossTotal ?? totals?.grossCharges ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </div>
          {(totals?.discountAmount || 0) > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>Hospital Concession / Discount:</span>
              <span className="font-mono font-medium">- ₹{(totals?.discountAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            </div>
          )}
          <div className="flex justify-between text-[#2A2A33]">
            <span>Applicable GST (CGST + SGST):</span>
            <span className="font-mono font-medium">₹{(totals?.totalTax ?? totals?.totalTaxes ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </div>
          <div className="border-t border-[#E5EAF0] pt-2 flex justify-between font-bold text-[#1F2D3D] text-sm">
            <span>Grand Total (Payable):</span>
            <span className="font-mono text-[#14313A]">₹{(totals?.grandTotal ?? totals?.netPayable ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </div>
          <div className="flex justify-between text-emerald-800">
            <span>Less: Advance / Deposits Paid:</span>
            <span className="font-mono font-semibold">- ₹{(totals?.totalAdvancePaid ?? totals?.totalAdvances ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </div>
          <div className="border-t-2 border-teal-800 pt-2 flex justify-between font-semibold text-sm">
            <span className="text-teal-950">Net Balance Due / (Refund):</span>
            <span className={`font-mono ${(totals?.balanceDue || 0) > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
              ₹{(totals?.balanceDue ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function PaymentReceiptView({ data }) {
  const patient = data.patientSnapshot || data.patient || {};
  return (
    <div className="py-4">
      <div className="text-center mb-6">
        <h3 className="text-lg font-bold text-[#1F2D3D] uppercase">OFFICIAL PAYMENT RECEIPT / VOUCHER</h3>
        <p className="text-xs text-[#2A2A33] font-mono">Receipt No: {data.receiptNumber || data.id}</p>
      </div>

      <div className="border border-[#E5EAF0] rounded-lg p-6 bg-[#F5FAFA] mb-6 space-y-4">
        <div className="grid grid-cols-2 gap-4 text-xs">
          <div>
            <span className="text-[#2A2A33] block">Received From Patient:</span>
            <span className="text-base font-bold text-[#1F2D3D]">{patient.name || data.patientName || 'Patient'}</span>
            <span className="text-[#2A2A33] block text-xs font-mono">UHID: {patient.id || data.patientId}</span>
          </div>
          <div className="text-right">
            <span className="text-[#2A2A33] block">Receipt Date & Time:</span>
            <span className="font-semibold text-[#101828]">{new Date(data.date || data.createdAt || Date.now()).toLocaleString('en-IN')}</span>
          </div>
        </div>

        <div className="border-t border-[#E5EAF0] pt-4 grid grid-cols-2 gap-4 text-xs">
          <div>
            <span className="text-[#2A2A33] block">IPD Admission / OPD Token:</span>
            <span className="font-semibold font-mono text-[#101828]">{data.admissionId || data.opdVisitId || 'General Account'}</span>
          </div>
          <div className="text-right">
            <span className="text-[#2A2A33] block">Payment Mode:</span>
            <span className="font-bold uppercase text-[#14313A]">{data.mode || 'Cash'} {data.referenceNumber ? `(Ref: ${data.referenceNumber})` : ''}</span>
          </div>
        </div>

        <div className="bg-emerald-50 border border-emerald-200 rounded p-4 text-center mt-4">
          <span className="text-xs text-emerald-800 font-semibold block uppercase">Amount Received</span>
          <span className="text-3xl font-mono font-semibold text-emerald-900">
            ₹{(data.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </span>
          <span className="text-xs text-emerald-700 block italic mt-1">
            Payment Category: {data.type || 'Inpatient Advance Deposit'}
          </span>
        </div>
      </div>
    </div>
  );
}

function OpdReceiptView({ data }) {
  const patient = data.patientSnapshot || data.patient || {};
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 bg-[#F5FAFA] p-4 rounded-lg border border-[#E5EAF0] text-xs">
        <div>
          <span className="text-[#2A2A33] block text-xs">PATIENT INFORMATION</span>
          <div className="text-base font-bold text-[#1F2D3D]">{patient.name || data.patientName}</div>
          <div className="text-[#2A2A33]">Age: {patient.age} Yrs | Gender: {patient.gender}</div>
          <div className="font-mono text-[#2A2A33]">UHID: {patient.id || data.patientId}</div>
        </div>
        <div className="text-right">
          <span className="text-[#2A2A33] block text-xs">CONSULTATION DETAILS</span>
          <div className="text-sm font-bold text-[#14313A]">Token No: #{data.tokenNumber || '1'}</div>
          <div className="text-slate-700 font-medium">Doctor: {data.doctorName || 'Consultant'}</div>
          <div className="text-[#2A2A33]">{data.department || 'Outpatient Clinic'}</div>
        </div>
      </div>

      {/* Vitals Summary */}
      {data.vitals && (
        <div className="border border-[#E5EAF0] rounded p-3 bg-white">
          <div className="font-bold text-xs text-slate-700 uppercase mb-2">Recorded Vitals</div>
          <div className="grid grid-cols-5 gap-2 text-center text-xs">
            <div className="p-2 bg-[#F5FAFA] rounded">BP: <span className="font-bold">{data.vitals.bp || '120/80'}</span> mmHg</div>
            <div className="p-2 bg-[#F5FAFA] rounded">Pulse: <span className="font-bold">{data.vitals.pulse || '74'}</span> bpm</div>
            <div className="p-2 bg-[#F5FAFA] rounded">SpO2: <span className="font-bold">{data.vitals.spo2 || '99'}%</span></div>
            <div className="p-2 bg-[#F5FAFA] rounded">Temp: <span className="font-bold">{data.vitals.temp || '98.4'}°F</span></div>
            <div className="p-2 bg-[#F5FAFA] rounded">Weight: <span className="font-bold">{data.vitals.weight || '65'} kg</span></div>
          </div>
        </div>
      )}

      {/* Clinical Notes & Prescriptions */}
      <div className="space-y-4">
        <div>
          <h4 className="font-bold text-xs text-teal-950 uppercase border-b border-[#E5EAF0] pb-1">Clinical Assessment & Diagnosis</h4>
          <p className="mt-1 text-[#101828] text-xs">{data.clinicalNotes || data.provisionalDiagnosis || 'Routine medical evaluation. Vitals stable.'}</p>
        </div>

        {data.prescriptions && data.prescriptions.length > 0 && (
          <div>
            <h4 className="font-bold text-xs text-teal-950 uppercase border-b border-[#E5EAF0] pb-1 mb-2">Prescription (Rx)</h4>
            <table className="w-full text-xs border border-[#E5EAF0]">
              <thead className="bg-slate-100">
                <tr>
                  <th className="p-2 text-left">Medicine Name</th>
                  <th className="p-2 text-left">Dosage</th>
                  <th className="p-2 text-left">Frequency</th>
                  <th className="p-2 text-left">Duration</th>
                  <th className="p-2 text-left">Instructions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAECF0]">
                {data.prescriptions.map((rx, idx) => (
                  <tr key={idx}>
                    <td className="p-2 font-bold text-[#101828]">{rx.medicineName}</td>
                    <td className="p-2 text-slate-700">{rx.dosage}</td>
                    <td className="p-2 text-slate-700">{rx.frequency}</td>
                    <td className="p-2 text-slate-700">{rx.duration}</td>
                    <td className="p-2 text-[#2A2A33] italic">{rx.instructions || 'After meals'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex justify-between items-center bg-teal-50 border border-[#E5EAF0] p-3 rounded">
          <span className="font-semibold text-teal-950">OPD Consultation Fee:</span>
          <span className="text-base font-bold font-mono text-[#14313A]">₹{(data.consultationFee || 500).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
        </div>
      </div>
    </div>
  );
}

function DischargeSummaryView({ data }) {
  const patient = data.patientSnapshot || data.patient || {};
  const admission = data.admissionSnapshot || data.admission || {};
  const clinical = data.clinicalSummary || {};

  return (
    <div className="space-y-4 text-xs">
      <div className="grid grid-cols-2 gap-4 bg-[#F5FAFA] p-4 rounded-lg border border-[#E5EAF0]">
        <div>
          <div className="font-bold text-[#1F2D3D] text-sm">{patient.name || 'Patient Name'}</div>
          <div>UHID: <span className="font-mono font-semibold">{patient.id || admission.patientId}</span></div>
          <div>Age / Gender: {patient.age} Yrs / {patient.gender}</div>
          <div>Phone: {patient.phone}</div>
        </div>
        <div className="text-right">
          <div>Admission Date: <span className="font-semibold">{admission.admissionDate ? new Date(admission.admissionDate).toLocaleDateString() : 'N/A'}</span></div>
          <div>Discharge Date: <span className="font-semibold">{data.dischargeDate ? new Date(data.dischargeDate).toLocaleDateString() : new Date().toLocaleDateString()}</span></div>
          <div>Consultant: <span className="font-semibold text-[#14313A]">{admission.attendingDoctor || 'Consultant'}</span></div>
          <div>Ward / Bed: <span className="font-semibold">{admission.ward} - Bed {admission.bedNumber}</span></div>
        </div>
      </div>

      <div className="border border-[#E5EAF0] rounded p-3">
        <div className="font-bold text-[#14313A] uppercase mb-1">Final Diagnosis</div>
        <p className="text-[#101828]">{clinical.finalDiagnosis || admission.provisionalDiagnosis || 'Resolved clinical condition'}</p>
      </div>

      <div className="border border-[#E5EAF0] rounded p-3">
        <div className="font-bold text-[#14313A] uppercase mb-1">Condition on Discharge</div>
        <p className="text-[#101828] font-medium text-emerald-800">{clinical.conditionOnDischarge || 'Hemodynamically stable, afebrile, vitals normal.'}</p>
      </div>

      <div className="border border-[#E5EAF0] rounded p-3">
        <div className="font-bold text-[#14313A] uppercase mb-1">Hospital Course & Treatment Rendered</div>
        <p className="text-[#101828] leading-relaxed">{clinical.hospitalCourse || 'Patient admitted with acute symptoms. Managed with IV hydration, appropriate medications, supportive care, and continuous monitoring. Responded well to therapy.'}</p>
      </div>

      <div className="border border-[#E5EAF0] rounded p-3">
        <div className="font-bold text-[#14313A] uppercase mb-1">Discharge Medications & Advice</div>
        <p className="text-[#101828] leading-relaxed whitespace-pre-line">{clinical.dischargeAdvice || '1. Continue prescribed oral medications for 5 days.\n2. Normal light diet, avoid spicy food.\n3. Adequate hydration.'}</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="p-3 bg-rose-50 border border-rose-200 rounded text-rose-900">
          <div className="font-bold uppercase text-xs mb-1">Emergency Warning Signs (Report to ER Immediately)</div>
          <p className="text-xs leading-tight">High fever (&gt;101°F), severe shortness of breath, chest pain, uncontrollable vomiting or acute weakness.</p>
        </div>
        <div className="p-3 bg-teal-50 border border-[#E5EAF0] rounded text-[#14313A]">
          <div className="font-bold uppercase text-xs mb-1">Follow-Up Review</div>
          <p className="text-xs font-semibold">Review with {admission.attendingDoctor || 'Consultant'} in OPD on {clinical.followUpDate || 'After 7 days'} at 10:00 AM.</p>
        </div>
      </div>
    </div>
  );
}

function GatePassView({ data }) {
  const patient = data.patientSnapshot || data.patient || {};
  return (
    <div className="space-y-6 py-6">
      <div className="text-center">
        <h2 className="text-xl font-semibold text-[#1F2D3D] ">PATIENT SECURITY EXIT GATE PASS</h2>
        <p className="text-xs text-[#2A2A33]">Authorized for hospital exit upon 100% clinical and financial clearance</p>
      </div>

      <div className="bg-[#F5FAFA] border-2 border-dashed border-slate-300 rounded-xl p-6 space-y-4">
        <div className="grid grid-cols-2 gap-4 text-xs">
          <div>
            <span className="text-[#2A2A33] block">Patient Name:</span>
            <span className="text-lg font-bold text-[#1F2D3D]">{patient.name || data.patientName}</span>
            <span className="text-[#2A2A33] block">UHID: {patient.id || data.patientId}</span>
          </div>
          <div className="text-right">
            <span className="text-[#2A2A33] block">Pass Issue Time:</span>
            <span className="font-bold text-[#101828]">{new Date().toLocaleString('en-IN')}</span>
            <span className="text-emerald-700 font-bold block mt-1">STATUS: ALL CLEARANCES GRANTED</span>
          </div>
        </div>

        <div className="border-t border-[#E5EAF0] pt-4 grid grid-cols-4 gap-2 text-center text-xs">
          <div className="p-2 bg-emerald-100 text-emerald-800 font-bold rounded">Clinical: APPROVED</div>
          <div className="p-2 bg-emerald-100 text-emerald-800 font-bold rounded">Pharmacy: CLEARED</div>
          <div className="p-2 bg-emerald-100 text-emerald-800 font-bold rounded">Nursing: CLEARED</div>
          <div className="p-2 bg-emerald-100 text-emerald-800 font-bold rounded">Billing: PAID IN FULL</div>
        </div>
      </div>
    </div>
  );
}
