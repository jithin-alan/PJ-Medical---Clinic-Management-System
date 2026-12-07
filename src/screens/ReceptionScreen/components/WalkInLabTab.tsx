import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Patient, PaymentMethod } from '../../../types';

interface LabTest {
  id: string;
  name: string;
  price: number;
  category: string;
  sample?: string;
}

interface WalkInLabTabProps {
  labTests: LabTest[];
  selectedPatient: Patient | null;
  setSelectedPatient: (p: Patient | null) => void;
  walkInName: string;
  setWalkInName: (n: string) => void;
  walkInAge: string;
  setWalkInAge: (a: string) => void;
  walkInPhone: string;
  setWalkInPhone: (p: string) => void;
  walkInSex: 'Male' | 'Female' | 'Other';
  setWalkInSex: (s: 'Male' | 'Female' | 'Other') => void;
  walkInReferringDoctor: string;
  setWalkInReferringDoctor: (d: string) => void;
  walkInLabIds: string[];
  setWalkInLabIds: (ids: string[]) => void;
  walkInPaymentMethod: PaymentMethod;
  setWalkInPaymentMethod: (m: PaymentMethod) => void;
  walkInUpiRef: string;
  setWalkInUpiRef: (r: string) => void;
  handleWalkInLabBilling: (e: React.FormEvent) => void;
  showToast: (type: 'success' | 'error' | 'warning' | 'info', message: string, title: string) => void;
}

export const WalkInLabTab: React.FC<WalkInLabTabProps> = ({
  labTests,
  selectedPatient,
  setSelectedPatient,
  walkInName,
  setWalkInName,
  walkInAge,
  setWalkInAge,
  walkInPhone,
  setWalkInPhone,
  walkInSex,
  setWalkInSex,
  walkInReferringDoctor,
  setWalkInReferringDoctor,
  walkInLabIds,
  setWalkInLabIds,
  walkInPaymentMethod,
  setWalkInPaymentMethod,
  walkInUpiRef,
  setWalkInUpiRef,
  handleWalkInLabBilling,
  showToast,
}) => {
  const [testSearch, setTestSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(labTests.map((t) => t.category)))],
    [labTests]
  );

  const filteredTests = useMemo(() => {
    const q = testSearch.trim().toLowerCase();
    return labTests.filter((test) => {
      const matchesCat = selectedCategory === 'All' || test.category === selectedCategory;
      const matchesQuery =
        !q ||
        test.name.toLowerCase().includes(q) ||
        test.category.toLowerCase().includes(q) ||
        (test.sample || '').toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [labTests, selectedCategory, testSearch]);

  const selectedTests = labTests.filter((test) => walkInLabIds.includes(test.id));
  const estimatedTotal = selectedTests.reduce((sum, test) => sum + Number(test.price || 0), 0);

  return (
    <div className="space-y-6">
      {/* Patient Details */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-bold text-slate-700">Patient Information</h3>
          {selectedPatient && (
            <button
              type="button"
              onClick={() => setSelectedPatient(null)}
              className="text-xs font-semibold text-teal-700 hover:text-teal-900 underline cursor-pointer"
            >
              Switch to New Walk-in Patient
            </button>
          )}
        </div>

        {selectedPatient ? (
          <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
              <div>
                <span className="text-xs text-slate-500 block">Name</span>
                <span className="font-medium text-slate-900">{selectedPatient.name}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">MRN</span>
                <span className="font-medium text-teal-700 font-mono">{selectedPatient.mrn}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Age</span>
                <span className="font-medium text-slate-900">{selectedPatient.age} yrs</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Sex</span>
                <span className="font-medium text-slate-900">{selectedPatient.sex}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Phone</span>
                <span className="font-medium text-slate-900 font-mono">{selectedPatient.phone}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Patient Name *</label>
              <input
                type="text"
                placeholder="Full Name"
                value={walkInName}
                onChange={(e) => setWalkInName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Age (yrs) *</label>
              <input
                type="number"
                placeholder="Age"
                value={walkInAge}
                onChange={(e) => setWalkInAge(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                min="0"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Sex</label>
              <select
                value={walkInSex}
                onChange={(e) => setWalkInSex(e.target.value as any)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Phone Number *</label>
              <input
                type="tel"
                placeholder="10-digit mobile number"
                value={walkInPhone}
                onChange={(e) => setWalkInPhone(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                required
              />
            </div>
          </div>
        )}
      </div>

      {/* Referring Doctor (Optional) */}
      <div className="max-w-md">
        <label className="block text-xs font-semibold text-slate-600 mb-1">
          Referring Doctor / Source (Optional)
        </label>
        <input
          type="text"
          placeholder="Walk-in / Self-Referred (or enter external doctor name)"
          value={walkInReferringDoctor}
          onChange={(e) => setWalkInReferringDoctor(e.target.value)}
          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
        />
      </div>

      {/* Lab Test Selection */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <label className="block text-sm font-bold text-slate-700">
            Select Laboratory Tests ({walkInLabIds.length} selected · {filteredTests.length} shown)
          </label>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={testSearch}
              onChange={(e) => setTestSearch(e.target.value)}
              placeholder="Search test name or sample..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-teal-600 text-white border-teal-600'
                  : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-72 overflow-y-auto p-4 border border-slate-200 rounded-lg">
          {filteredTests.length === 0 ? (
            <div className="col-span-full py-6 text-center text-sm text-slate-400">
              No laboratory tests match "{testSearch}".
            </div>
          ) : (
            filteredTests.map((test) => (
              <label key={test.id} className="flex items-start gap-2 p-2.5 border border-slate-200 rounded hover:bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={walkInLabIds.includes(test.id)}
                  onChange={(e) => {
                    const newIds = e.target.checked
                      ? [...walkInLabIds, test.id]
                      : walkInLabIds.filter(id => id !== test.id);
                    setWalkInLabIds(newIds);
                  }}
                  className="mt-1"
                />
                <div>
                  <div className="font-medium text-slate-900">{test.name}</div>
                  <div className="text-xs text-slate-500">
                    ₹{test.price.toLocaleString('en-IN')} • {test.category}
                    {test.sample && ` • Sample: ${test.sample}`}
                  </div>
                </div>
              </label>
            ))
          )}
        </div>
      </div>

      {/* Payment & Estimated Amount */}
      <form onSubmit={handleWalkInLabBilling} className="border-t pt-6 space-y-4">
        {/* Estimated Bill Preview */}
        <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-bold uppercase tracking-wide text-teal-800">
              Estimated Lab Bill Amount ({selectedTests.length} test{selectedTests.length === 1 ? '' : 's'})
            </div>
            {selectedTests.length > 0 ? (
              <div className="mt-1 flex flex-wrap gap-1.5 text-xs text-slate-700">
                {selectedTests.map((test) => (
                  <span key={test.id} className="px-2 py-0.5 rounded bg-white border border-teal-200 font-medium">
                    {test.name}: ₹{test.price.toLocaleString('en-IN')}
                  </span>
                ))}
              </div>
            ) : (
              <div className="mt-1 text-xs text-slate-500">
                Select one or more laboratory tests above to see the estimated amount.
              </div>
            )}
          </div>
          <div className="text-left sm:text-right shrink-0">
            <div className="text-[11px] font-semibold uppercase text-slate-500">Estimated Total</div>
            <div className="text-2xl font-black font-mono text-teal-900">
              ₹{estimatedTotal.toLocaleString('en-IN')}
            </div>
            <div className="text-[10px] text-slate-500">Exempt from GST</div>
          </div>
        </div>

        <h3 className="text-sm font-bold text-slate-700">Payment</h3>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">Payment Method</label>
            <div className="flex gap-3">
              {[
                ['cash', 'Cash'] as const,
                ['upi', 'UPI'] as const,
                ['card', 'Card'] as const,
              ].map(([method, label]) => (
                <label key={method} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="walkin-payment"
                    checked={walkInPaymentMethod === method}
                    onChange={() => setWalkInPaymentMethod(method)}
                    className="text-teal-600"
                  />
                  <span className="text-sm">{label}</span>
                </label>
              ))}
            </div>

            {walkInPaymentMethod === 'upi' && (
              <input
                type="text"
                placeholder="UPI Transaction ID"
                value={walkInUpiRef}
                onChange={(e) => setWalkInUpiRef(e.target.value)}
                className="mt-2 w-full px-3 py-2 border border-slate-300 rounded-lg"
                required
              />
            )}
          </div>

          <button
            type="submit"
            disabled={walkInLabIds.length === 0}
            className="w-full bg-teal-600 hover:bg-teal-700 text-white py-2.5 rounded-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {selectedPatient
              ? `Bill Walk-in Lab Tests${estimatedTotal > 0 ? ` · ₹${estimatedTotal.toLocaleString('en-IN')}` : ''}`
              : `Bill for New Patient${estimatedTotal > 0 ? ` · ₹${estimatedTotal.toLocaleString('en-IN')}` : ''}`}
          </button>
        </div>
      </form>
    </div>
  );
};