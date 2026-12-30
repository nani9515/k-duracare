import React, { useState, useEffect } from 'react';
import { 
  getChargeMaster, 
  saveServiceToChargeMaster, 
  toggleServiceStatus 
} from '../services/billingAndClinicalService';

export default function ChargeMaster() {
  const [services, setServices] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);

  const [formState, setFormState] = useState({
    code: '',
    name: '',
    category: 'Laboratory & Pathology',
    standardRate: 500,
    aarogyasriRate: 350,
    insuranceRate: 450,
    gstRate: 0,
    unit: 'Per Test',
    description: '',
    active: true,
  });

  const categories = [
    'ALL',
    'Consultation & Doctor Rounds',
    'Room & Bed Charges',
    'Nursing Care & Monitoring',
    'Laboratory & Pathology',
    'Radiology & Imaging',
    'Surgery & Operation Theatre',
    'Pharmacy & Consumables',
    'Procedures & Minor OT',
    'Emergency & Ambulance',
  ];

  const loadData = () => {
    setServices(getChargeMaster());
  };

  useEffect(() => {
    loadData();
    window.addEventListener('kduracare:billing_data_updated', loadData);
    return () => window.removeEventListener('kduracare:billing_data_updated', loadData);
  }, []);

  const filteredServices = services.filter(s => {
    const matchesSearch = 
      s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.description && s.description.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const matchesCat = selectedCategory === 'ALL' || s.category === selectedCategory;
    return matchesSearch && matchesCat;
  });

  const handleOpenAdd = () => {
    setEditingService(null);
    setFormState({
      code: `SRV-CUST-${Date.now().toString().slice(-4)}`,
      name: '',
      category: 'Laboratory & Pathology',
      standardRate: 500,
      aarogyasriRate: 350,
      insuranceRate: 450,
      gstRate: 0,
      unit: 'Per Procedure',
      description: '',
      active: true,
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (svc) => {
    setEditingService(svc);
    setFormState({ ...svc });
    setIsModalOpen(true);
  };

  const handleToggleStatus = (id) => {
    try {
      toggleServiceStatus(id);
      loadData();
    } catch (err) {
      alert(`Toggle failed: ${err.message}`);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formState.name || !formState.code) {
      alert('Service Code and Name are mandatory.');
      return;
    }

    try {
      saveServiceToChargeMaster({
        ...formState,
        id: editingService ? editingService.id : undefined,
        standardRate: parseFloat(formState.standardRate) || 0,
        aarogyasriRate: parseFloat(formState.aarogyasriRate) || 0,
        insuranceRate: parseFloat(formState.insuranceRate) || 0,
        gstRate: parseFloat(formState.gstRate) || 0,
      });

      alert(`Service '${formState.name}' saved successfully in Charge Master!`);
      setIsModalOpen(false);
      loadData();
    } catch (err) {
      alert(`Save failed: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-accent-ink tracking-tight">Hospital Service & Charge Master</h1>
          <p className="text-sm text-ink-2">
            Kanaka Durga Hospital Master Tariff: Multi-Tier Pricing (Standard, Aarogyasri Trust, Insurance TPA) & GST Rules
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleOpenAdd}
            className="inline-flex items-center px-4 py-2.5 bg-accent hover:bg-accent text-on-accent font-medium text-sm rounded-xl transition-all shadow-sm shadow-teal-700/20"
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
            </svg>
            Add Billable Service
          </button>
        </div>
      </div>

      {/* KPI Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-surface p-5 rounded-2xl border border-line shadow-sm">
          <p className="text-xs font-medium text-ink-3 uppercase tracking-wider">Total Services</p>
          <p className="text-2xl font-bold text-ink mt-1">{services.length}</p>
          <span className="text-xs text-accent-ink font-medium">Standardized Billing Codes</span>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-line shadow-sm">
          <p className="text-xs font-medium text-ink-3 uppercase tracking-wider">Active Services</p>
          <p className="text-2xl font-bold text-ok-ink mt-1">{services.filter(s => s.active).length}</p>
          <span className="text-xs text-ok-ink font-medium">Currently Billable</span>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-line shadow-sm">
          <p className="text-xs font-medium text-ink-3 uppercase tracking-wider">Aarogyasri Packages</p>
          <p className="text-2xl font-bold text-accent-ink mt-1">{services.filter(s => s.aarogyasriRate > 0).length}</p>
          <span className="text-xs text-ink-2 font-medium">AP Govt Capped Rates</span>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-line shadow-sm">
          <p className="text-xs font-medium text-ink-3 uppercase tracking-wider">Categories</p>
          <p className="text-2xl font-bold text-ink mt-1">{categories.length - 1}</p>
          <span className="text-xs text-ink-2 font-medium">Clinical & Diagnostic Departs</span>
        </div>
      </div>

      {/* Search & Category Filter */}
      <div className="bg-surface p-4 rounded-2xl border border-line shadow-sm space-y-4">
        <div className="relative w-full md:w-96">
          <input
            type="text"
            placeholder="Search service name, billing code, or description..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 text-xs bg-well border border-line rounded-xl focus:outline-none focus:ring-2 focus:ring-accent/35 text-ink"
          />
          <svg className="w-4 h-4 text-ink-3 absolute left-3.5 top-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>

        {/* Categories Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                selectedCategory === cat
                  ? 'bg-accent text-on-accent'
                  : 'bg-well-2 text-ink-2 hover:bg-well-2'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Charge Master Table */}
      <div className="bg-surface rounded-2xl border border-line shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-well text-ink-2 uppercase tracking-wider text-[11px] border-b border-line">
              <tr>
                <th className="py-3.5 px-4 font-semibold">Service Code & Name</th>
                <th className="py-3.5 px-4 font-semibold">Category / Unit</th>
                <th className="py-3.5 px-4 font-semibold text-right">Standard (₹)</th>
                <th className="py-3.5 px-4 font-semibold text-right">Aarogyasri (₹)</th>
                <th className="py-3.5 px-4 font-semibold text-right">Insurance (₹)</th>
                <th className="py-3.5 px-4 font-semibold text-center">GST %</th>
                <th className="py-3.5 px-4 font-semibold text-center">Status</th>
                <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredServices.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-8 text-center text-ink-3">
                    No matching services found in Charge Master.
                  </td>
                </tr>
              ) : (
                filteredServices.map((svc) => (
                  <tr key={svc.id} className="hover:bg-well transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-accent-ink text-sm">{svc.name}</div>
                      <div className="font-mono text-accent-ink text-[11px] font-semibold">{svc.code}</div>
                      {svc.description && (
                        <div className="text-[10px] text-ink-3 truncate max-w-xs">{svc.description}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-block px-2 py-0.5 rounded text-[10px] font-medium bg-well-2 text-ink-2">
                        {svc.category}
                      </span>
                      <div className="text-[10px] text-ink-3 mt-0.5">{svc.unit || 'Per Item'}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-accent-ink text-xs">
                      ₹{(svc.standardRate || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold text-accent-ink text-xs">
                      ₹{(svc.aarogyasriRate || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold text-info-ink text-xs">
                      ₹{(svc.insuranceRate || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono text-ink-2">
                      {svc.gstRate}%
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <button
                        onClick={() => handleToggleStatus(svc.id)}
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold transition-colors ${
                          svc.active
                            ? 'bg-ok-soft text-ok-ink hover:bg-ok-soft'
                            : 'bg-well-2 text-ink-2 hover:bg-well-2'
                        }`}
                      >
                        {svc.active ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => handleOpenEdit(svc)}
                        className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-well text-accent-ink hover:bg-accent-soft border border-line transition-colors"
                      >
                        Edit Rate
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Add / Edit Service */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-xl bg-surface rounded-2xl shadow-2xl overflow-hidden p-6 md:p-8 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <h3 className="text-base font-bold text-accent-ink">
                {editingService ? `Edit Service: ${editingService.name}` : 'Add New Hospital Billable Service'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-ink-3 hover:text-ink-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-ink-2 mb-1">Service Code *</label>
                  <input
                    type="text"
                    required
                    value={formState.code}
                    onChange={(e) => setFormState({ ...formState, code: e.target.value })}
                    className="w-full p-2 bg-well border border-line rounded-lg font-mono text-ink"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-ink-2 mb-1">Category *</label>
                  <select
                    value={formState.category}
                    onChange={(e) => setFormState({ ...formState, category: e.target.value })}
                    className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                  >
                    {categories.filter(c => c !== 'ALL').map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Service / Procedure Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Complete Blood Count (CBC) with Automated Differential"
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-ink-2 mb-1">Standard Rate (₹) *</label>
                  <input
                    type="number"
                    required
                    value={formState.standardRate}
                    onChange={(e) => setFormState({ ...formState, standardRate: e.target.value })}
                    className="w-full p-2 bg-well border border-line rounded-lg font-mono font-bold text-accent-ink"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-accent-ink mb-1">Aarogyasri Rate (₹)</label>
                  <input
                    type="number"
                    value={formState.aarogyasriRate}
                    onChange={(e) => setFormState({ ...formState, aarogyasriRate: e.target.value })}
                    className="w-full p-2 bg-accent-soft border border-line rounded-lg font-mono font-bold text-accent-ink"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-info-ink mb-1">Insurance Rate (₹)</label>
                  <input
                    type="number"
                    value={formState.insuranceRate}
                    onChange={(e) => setFormState({ ...formState, insuranceRate: e.target.value })}
                    className="w-full p-2 bg-info-soft border border-info/35 rounded-lg font-mono font-bold text-info-ink"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-ink-2 mb-1">GST Slab (%)</label>
                  <select
                    value={formState.gstRate}
                    onChange={(e) => setFormState({ ...formState, gstRate: e.target.value })}
                    className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                  >
                    <option value={0}>0% (Health Care Exemption)</option>
                    <option value={5}>5% (Specified Consumables/Rooms &gt; 5k)</option>
                    <option value={12}>12% (Standard Medical Goods)</option>
                    <option value={18}>18% (Commercial / Cosmetic)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-ink-2 mb-1">Billing Unit</label>
                  <input
                    type="text"
                    value={formState.unit}
                    onChange={(e) => setFormState({ ...formState, unit: e.target.value })}
                    placeholder="e.g. Per Day / Per Test / Per Session"
                    className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Description / Clinical Remarks</label>
                <textarea
                  rows="2"
                  value={formState.description}
                  onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                  placeholder="Optional details about procedure or specimen requirements"
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                ></textarea>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="activeCheck"
                  checked={formState.active}
                  onChange={(e) => setFormState({ ...formState, active: e.target.checked })}
                  className="rounded text-accent-ink focus:ring-accent/35 w-4 h-4"
                />
                <label htmlFor="activeCheck" className="font-semibold text-ink-2">
                  Service is Active and selectable across Hospital billing
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-line text-ink-2 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-accent hover:bg-accent text-on-accent font-medium rounded-lg"
                >
                  Save Service
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
