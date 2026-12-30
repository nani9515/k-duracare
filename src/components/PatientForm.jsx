import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { DOCTORS, nextNumbers, registerPatient, usePatients } from '../data/patients';
import { Field, Modal } from './ui';

const BLOOD = ['Not known', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const PHONE = { type: 'tel', inputMode: 'tel', pattern: '[0-9+ ]{10,16}', title: 'A phone number with at least 10 digits' };

const Section = ({ title, children }) => (
  <fieldset className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
    <legend className="mb-1 font-semibold">{title}</legend>
    {children}
  </fieldset>
);
const Pick = ({ name, options, ...props }) => <select name={name} className="input-field" {...props}>{options.map((o) => <option key={o}>{o}</option>)}</select>;

/** The full front desk registration. `onDone` receives the saved record. */
export default function PatientForm({ onClose, onDone }) {
  const patients = usePatients();
  const next = nextNumbers(patients);
  const [aadhaar, setAadhaar] = useState('');
  const [payment, setPayment] = useState('Cash');
  const input = (name, props) => <input name={name} autoComplete="off" className="input-field" {...props} />;

  const submit = (e) => {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    const record = registerPatient(form);
    toast.success(`${record.name} is registered. ${record.uhid}, token ${record.token}.`);
    onDone?.(record);
    onClose();
  };

  return (
    <Modal open size="lg" onClose={onClose} icon={UserPlus} title="Register a patient" description={`${next.uhid}, token ${next.token}`}
      footer={<><button type="button" className="btn-secondary" onClick={onClose}>Cancel</button><button type="submit" form="patient-form" className="btn-primary">Register and issue token</button></>}>
      <form id="patient-form" onSubmit={submit} className="grid gap-6 sm:grid-cols-2">
        <Section title="Identity">
          <Field label="UHID" hint="Given automatically"><input readOnly value={next.uhid} className="input-field font-mono" /></Field>
          <Field label="Aadhaar number" hint="12 digits. Only the last 4 are saved.">{input('aadhaar', { inputMode: 'numeric', value: aadhaar, placeholder: '0000 0000 0000', pattern: '[0-9]{4} ?[0-9]{4} ?[0-9]{4}', title: '12 digits', maxLength: 14, onChange: (e) => setAadhaar(e.target.value.replace(/\D/g, '').slice(0, 12).replace(/(\d{4})(?=\d)/g, '$1 ')) })}</Field>
          <Field label="Full name" required>{input('name', { required: true })}</Field>
          <Field label="Gender" required><Pick name="gender" options={['Female', 'Male', 'Other']} /></Field>
          <Field label="Age in years" required>{input('age', { type: 'number', min: 0, max: 130, required: true })}</Field>
          <Field label="Date of birth">{input('dob', { type: 'date', max: new Date().toLocaleDateString('en-CA') })}</Field>
          <Field label="Blood group"><Pick name="bloodGroup" options={BLOOD} /></Field>
          <Field label="Marital status"><Pick name="marital" options={['Single', 'Married', 'Widowed', 'Divorced']} /></Field>
        </Section>
        <Section title="Contact">
          <Field label="Phone" required>{input('phone', { ...PHONE, required: true })}</Field>
          <Field label="Email">{input('email', { type: 'email' })}</Field>
          <div className="sm:col-span-2"><Field label="Address" required><textarea name="address" rows={2} required className="input-field" /></Field></div>
          <Field label="City or village">{input('city')}</Field>
          <Field label="PIN code">{input('pin', { inputMode: 'numeric', pattern: '[0-9]{6}', title: '6 digits', maxLength: 6 })}</Field>
          <Field label="Guardian or relative">{input('guardian')}</Field>
          <Field label="Emergency phone">{input('emergencyPhone', PHONE)}</Field>
        </Section>
        <Section title="Visit">
          <Field label="Visit type"><Pick name="visitType" options={['OPD', 'IPD', 'Emergency']} /></Field>
          <Field label="Consulting doctor"><select name="doctor" className="input-field">{DOCTORS.map((d) => <option key={d.name} value={d.name}>{d.name} ({d.dept}, {d.room})</option>)}</select></Field>
          <Field label="Referred by">{input('referredBy')}</Field>
          <Field label="Known allergies">{input('allergies')}</Field>
          <div className="sm:col-span-2"><Field label="Reason for the visit"><textarea name="complaint" rows={2} className="input-field" /></Field></div>
        </Section>
        <Section title="Payment">
          <Field label="Paying by"><Pick name="payment" value={payment} onChange={(e) => setPayment(e.target.value)} options={['Cash', 'Card', 'UPI', 'Insurance', 'Government scheme']} /></Field>
          {(payment === 'Insurance' || payment === 'Government scheme') && <>
            <Field label={payment === 'Insurance' ? 'Insurer' : 'Scheme'} required>{input('insurer', { required: true })}</Field>
            <Field label="Policy or card number" required>{input('policyNo', { required: true })}</Field>
          </>}
        </Section>
      </form>
    </Modal>
  );
}
