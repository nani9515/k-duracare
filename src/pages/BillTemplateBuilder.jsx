import React, { useState, useEffect } from 'react';
import { getAllBillTemplates, saveBillTemplate } from '../services/billingAndClinicalService';
import { useHospitalConfig } from '../context/HospitalConfigContext';

export default function BillTemplateBuilder() {
  const [templates, setTemplates] = useState([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState('TPL-IPD-DETAILED');
  const [templateConfig, setTemplateConfig] = useState(null);
  const { config } = useHospitalConfig();

  const loadTemplates = () => {
    const list = getAllBillTemplates();
    setTemplates(list);
    if (!templateConfig) {
      const active = list.find(t => t.id === selectedTemplateId) || list[0];
      if (active) setTemplateConfig({ ...active });
    }
  };

  useEffect(() => {
    loadTemplates();
  }, []);

  const handleSelectTemplate = (id) => {
    setSelectedTemplateId(id);
    const chosen = templates.find(t => t.id === id);
    if (chosen) setTemplateConfig({ ...chosen });
  };

  const handleToggleOption = (key) => {
    if (!templateConfig) return;
    setTemplateConfig(prev => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleSave = () => {
    if (!templateConfig) return;
    try {
      saveBillTemplate(templateConfig);
      alert(`Bill template '${templateConfig.name}' saved successfully!`);
      loadTemplates();
    } catch (err) {
      alert(`Save failed: ${err.message}`);
    }
  };

  if (!templateConfig) return null;

  const hospitalName = config?.hospital?.name || 'Kanaka Durga Hospital';
  const hospitalSubtitle = config?.hospital?.tagline || 'A Unit of Dr K B Chowdary Healthcare Providers';
  const hospitalAddress = config?.hospital?.address || 'Door No. 12-34/5, Hospital Road, Near Clock Tower, Guntur - 522001, AP';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink tracking-tight">Visual Bill & Invoice Template Designer</h1>
          <p className="text-sm text-ink-2">
            Customize Hospital Invoice Headers, Columns, Bank RTGS/UPI Blocks, Disclaimers & Signatures without Code Changes
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleSave}
            className="inline-flex items-center px-4 py-2.5 bg-accent hover:bg-accent text-on-accent font-medium text-sm rounded-xl transition-all shadow-sm"
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
            </svg>
            Save Template Customizations
          </button>
        </div>
      </div>

      {/* Template Selector Bar */}
      <div className="bg-surface p-4 rounded-2xl border border-line shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold text-ink-2">Active Template:</span>
          <div className="flex gap-2">
            {templates.map(tpl => (
              <button
                key={tpl.id}
                onClick={() => handleSelectTemplate(tpl.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  selectedTemplateId === tpl.id
                    ? 'bg-accent text-on-accent shadow-sm'
                    : 'bg-well-2 text-ink-2 hover:bg-well-2'
                }`}
              >
                {tpl.name} ({tpl.format})
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Dual Pane Layout: Controls & Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Pane: Customization Controls (5 cols) */}
        <div className="lg:col-span-5 bg-surface p-6 rounded-2xl border border-line shadow-sm space-y-5 text-xs">
          <div className="border-b border-line pb-3">
            <h2 className="text-sm font-bold text-ink ">Template Configuration</h2>
            <p className="text-ink-2">Toggle sections and edit text fields for this format.</p>
          </div>

          {/* Header Controls */}
          <div className="space-y-3">
            <h3 className="font-bold text-ink text-xs text-accent-ink">1. Hospital Header & Branding</h3>
            
            <label className="flex items-center justify-between p-2.5 bg-well rounded-xl cursor-pointer hover:bg-well-2">
              <span className="font-medium text-ink-2">Display Hospital Header Logo & Name</span>
              <input
                type="checkbox"
                checked={templateConfig.showHeader}
                onChange={() => handleToggleOption('showHeader')}
                className="w-4 h-4 text-accent-ink rounded"
              />
            </label>

            <label className="flex items-center justify-between p-2.5 bg-well rounded-xl cursor-pointer hover:bg-well-2">
              <span className="font-medium text-ink-2">Display NABH Accredited Badge</span>
              <input
                type="checkbox"
                checked={templateConfig.showNabhBadge !== false}
                onChange={() => handleToggleOption('showNabhBadge')}
                className="w-4 h-4 text-accent-ink rounded"
              />
            </label>

            <label className="flex items-center justify-between p-2.5 bg-well rounded-xl cursor-pointer hover:bg-well-2">
              <span className="font-medium text-ink-2">Display GSTIN & Corporate Identity (CIN)</span>
              <input
                type="checkbox"
                checked={templateConfig.showGstin}
                onChange={() => handleToggleOption('showGstin')}
                className="w-4 h-4 text-accent-ink rounded"
              />
            </label>
          </div>

          {/* Table Column Controls */}
          <div className="space-y-3 pt-2">
            <h3 className="font-bold text-ink text-xs text-accent-ink">2. Itemized Table Columns</h3>

            <label className="flex items-center justify-between p-2.5 bg-well rounded-xl cursor-pointer hover:bg-well-2">
              <span className="font-medium text-ink-2">Show Department / Category Column</span>
              <input
                type="checkbox"
                checked={templateConfig.showCategoryColumn}
                onChange={() => handleToggleOption('showCategoryColumn')}
                className="w-4 h-4 text-accent-ink rounded"
              />
            </label>

            <label className="flex items-center justify-between p-2.5 bg-well rounded-xl cursor-pointer hover:bg-well-2">
              <span className="font-medium text-ink-2">Show GST Slab Rate Column</span>
              <input
                type="checkbox"
                checked={templateConfig.showTaxBreakup}
                onChange={() => handleToggleOption('showTaxBreakup')}
                className="w-4 h-4 text-accent-ink rounded"
              />
            </label>
          </div>

          {/* Bank & Payment Info Controls */}
          <div className="space-y-3 pt-2">
            <h3 className="font-bold text-ink text-xs text-accent-ink">3. Payment & Settlement Section</h3>

            <label className="flex items-center justify-between p-2.5 bg-well rounded-xl cursor-pointer hover:bg-well-2">
              <span className="font-medium text-ink-2">Display Bank RTGS / NEFT & UPI QR Details</span>
              <input
                type="checkbox"
                checked={templateConfig.showBankDetails}
                onChange={() => handleToggleOption('showBankDetails')}
                className="w-4 h-4 text-accent-ink rounded"
              />
            </label>

            <label className="flex items-center justify-between p-2.5 bg-well rounded-xl cursor-pointer hover:bg-well-2">
              <span className="font-medium text-ink-2">Display 3-Tier Signatory Sign-off Block</span>
              <input
                type="checkbox"
                checked={templateConfig.showSignatures}
                onChange={() => handleToggleOption('showSignatures')}
                className="w-4 h-4 text-accent-ink rounded"
              />
            </label>
          </div>

          {/* Terms & Footer Note */}
          <div className="space-y-2 pt-2">
            <label className="block font-semibold text-ink-2">Terms & Conditions Disclaimer Text</label>
            <textarea
              rows="3"
              value={templateConfig.termsAndConditions || ''}
              onChange={(e) => setTemplateConfig({ ...templateConfig, termsAndConditions: e.target.value })}
              className="w-full p-2 bg-well border border-line rounded-lg text-ink"
            ></textarea>
          </div>
        </div>

        {/* Right Pane: Live Reactive Preview (7 cols) */}
        <div className="lg:col-span-7 bg-well-2 p-6 rounded-2xl border border-line shadow-inner flex flex-col items-center">
          <div className="text-xs font-bold text-ink-2 mb-3">
            Live Reactive Preview ({templateConfig.format} Mode)
          </div>

          {/* Preview Sheet */}
          <div
            className={`paper w-full bg-surface shadow-xl rounded-xl p-8 text-xs border border-line transition-all ${
              templateConfig.format === 'Thermal 80mm' ? 'max-w-sm text-xs' : 'max-w-xl'
            }`}
          >
            {/* Header */}
            {templateConfig.showHeader && (
              <div className="border-b-2 border-accent/35 pb-4 mb-4 text-center">
                <div className="flex items-center justify-center space-x-2">
                  <span className="text-xl font-semibold uppercase text-accent-ink tracking-tight">{hospitalName}</span>
                  {templateConfig.showNabhBadge !== false && (
                    <span className="text-xs font-bold bg-accent-soft text-accent-ink px-1.5 py-0.5 rounded border border-accent/35">
                      NABH
                    </span>
                  )}
                </div>
                <p className="text-xs font-semibold text-ink-2 italic">{hospitalSubtitle}</p>
                <p className="text-xs text-ink-2 mt-0.5 leading-tight">{hospitalAddress}</p>
                {templateConfig.showGstin && (
                  <div className="text-xs text-ink-2 mt-1 font-mono">
                    GSTIN: 37AAAAK9988D1Z5 • CIN: U85110AP2014PTC093412
                  </div>
                )}
                <div className="mt-2 inline-block bg-[#0f2f38] text-white font-bold text-xs uppercase px-3 py-0.5 rounded">
                  {/OPD/.test(templateConfig.type) ? 'OPD consultation receipt' : 'Tax invoice / inpatient final bill'}
                </div>
              </div>
            )}

            {/* Patient Info Demo Box */}
            <div className="bg-well p-3 rounded-lg border border-line mb-4 grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-ink-3 block">PATIENT:</span>
                <span className="font-bold text-accent-ink">Dr. Rajesh Varma</span>
                <span className="block font-mono text-accent-ink">UHID: KD-PAT-2026-1001</span>
              </div>
              <div className="text-right">
                <span className="text-ink-3 block">INVOICE NO:</span>
                <span className="font-mono font-bold text-accent-ink">INV-2026-0042</span>
                <span className="block text-ink-2">Date: {new Date().toLocaleDateString()}</span>
              </div>
            </div>

            {/* Mock Itemized Table */}
            <table className="w-full text-left text-xs mb-4 border-collapse">
              <thead className="bg-well-2 text-ink-2">
                <tr>
                  <th className="p-1.5">Description</th>
                  {templateConfig.showCategoryColumn && <th className="p-1.5">Category</th>}
                  <th className="p-1.5 text-right">Rate</th>
                  <th className="p-1.5 text-center">Qty</th>
                  {templateConfig.showTaxBreakup && <th className="p-1.5 text-right">GST</th>}
                  <th className="p-1.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                <tr>
                  <td className="p-1.5 font-medium">ICU Bed Charge (Day 1-3)</td>
                  {templateConfig.showCategoryColumn && <td className="p-1.5 text-ink-3">Room & Bed</td>}
                  <td className="p-1.5 text-right font-mono">₹4,500</td>
                  <td className="p-1.5 text-center">3</td>
                  {templateConfig.showTaxBreakup && <td className="p-1.5 text-right">5%</td>}
                  <td className="p-1.5 text-right font-mono font-bold">₹13,500</td>
                </tr>
                <tr>
                  <td className="p-1.5 font-medium">Critical Care Doctor Rounds</td>
                  {templateConfig.showCategoryColumn && <td className="p-1.5 text-ink-3">Consultation</td>}
                  <td className="p-1.5 text-right font-mono">₹1,500</td>
                  <td className="p-1.5 text-center">3</td>
                  {templateConfig.showTaxBreakup && <td className="p-1.5 text-right">0%</td>}
                  <td className="p-1.5 text-right font-mono font-bold">₹4,500</td>
                </tr>
              </tbody>
            </table>

            {/* Calculations Box */}
            <div className="bg-well p-3 rounded-lg border border-line space-y-1 text-xs text-right font-mono">
              <div className="flex justify-between">
                <span className="text-ink-2">Gross Total:</span>
                <span className="font-bold text-ink">₹18,000.00</span>
              </div>
              <div className="flex justify-between text-ok-ink">
                <span>Advance Paid:</span>
                <span className="font-bold">- ₹10,000.00</span>
              </div>
              <div className="border-t border-line-2 pt-1 flex justify-between text-xs font-semibold text-crit-ink">
                <span>Net Balance Due:</span>
                <span>₹8,000.00</span>
              </div>
            </div>

            {/* Bank Details */}
            {templateConfig.showBankDetails && (
              <div className="mt-4 p-2.5 bg-accent-soft border border-line rounded text-xs text-accent-ink font-mono">
                <div className="font-bold uppercase text-xs mb-1">Bank RTGS / NEFT & UPI QR</div>
                <div>{templateConfig.bankDetails?.accountName || hospitalName}, {templateConfig.bankDetails?.bankName || 'State Bank of India'}</div>
                <div>A/C {templateConfig.bankDetails?.accountNumber || '39482019348'}, IFSC {templateConfig.bankDetails?.ifscCode || 'SBIN0001234'}</div>
                <div>UPI ID: {templateConfig.bankDetails?.upiId || 'kanakadurgahosp@sbi'}</div>
              </div>
            )}

            {/* Terms */}
            {templateConfig.termsAndConditions && (
              <div className="mt-3 whitespace-pre-line text-xs leading-snug text-ink-3">
                {templateConfig.termsAndConditions}
              </div>
            )}

            {/* Signatures */}
            {templateConfig.showSignatures && (
              <div className="mt-6 pt-4 border-t border-line grid grid-cols-3 gap-2 text-center text-xs text-ink-2">
                <div className="border-t border-line-2 pt-1">Patient Sign</div>
                <div className="border-t border-line-2 pt-1">Cashier</div>
                <div className="border-t border-accent/35 pt-1 font-bold text-accent-ink uppercase">For Kanaka Durga Hospital</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
