import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Check, ScanFace } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { employees } from '../data/employees';
import { punch, usePunches } from '../data/punches';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { Avatar, Card, DataTable, EmptyState, Field, Pill } from '../components/ui';

export default function FaceAttendance() {
  const { user, canViewTeamAttendance } = useAuth();
  const team = canViewTeamAttendance();
  const punches = usePunches();
  const people = [
    { empId: user.empId, name: user.name, department: user.deptScope || user.dept },
    ...(team ? employees.filter((e) => !user.deptScope || e.department === user.deptScope).map((e) => ({ empId: e.id, name: e.name, department: e.department })) : []),
  ];
  const [who, setWho] = useState(user.empId);
  const [state, setState] = useState('off');
  const [shot, setShot] = useState('');
  const video = useRef(null);
  const stream = useRef(null);
  const alive = useRef(true);
  const mine = team ? punches : punches.filter((p) => p.empId === user.empId);

  const stop = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  };
  useEffect(() => { alive.current = true; return () => { alive.current = false; stop(); }; }, []);

  const start = async () => {
    setState('starting');
    setShot('');
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      // The page may have closed while the browser was asking for permission.
      if (!alive.current) { media.getTracks().forEach((t) => t.stop()); return; }
      stream.current = media;
      video.current.srcObject = media;
      await video.current.play();
      setState('on');
    } catch {
      stop();
      setState('blocked');
    }
  };

  const capture = () => {
    const el = video.current;
    const canvas = Object.assign(document.createElement('canvas'), { width: el.videoWidth || 640, height: el.videoHeight || 480 });
    canvas.getContext('2d').drawImage(el, 0, 0, canvas.width, canvas.height);
    setShot(canvas.toDataURL('image/jpeg', 0.8));
    stop();
    setState('off');
    const person = people.find((p) => p.empId === who);
    const { at, kind } = punch(person);
    toast.success(`${person.name} punched ${kind} at ${at}.`);
  };

  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Face check-in" description="Punch in and out with the camera" items={[{ label: 'Attendance' }, { label: 'Face check-in' }]} />
      <div className="grid items-start gap-5 lg:grid-cols-[1.2fr_1fr]">
        <Card title="Camera" description="The first check of the day punches in, the next one punches out">
          <div className="dark relative aspect-[4/3] overflow-hidden rounded-2xl bg-[oklch(0.2_0.02_262)] text-white">
            <video ref={video} muted playsInline aria-label="Your camera" className={state === 'on' ? 'h-full w-full -scale-x-100 object-cover' : 'hidden'} />
            {state !== 'on' && (shot
              ? <img src={shot} alt="The picture just taken" className="h-full w-full -scale-x-100 object-cover" />
              : <div className="absolute inset-0 grid place-content-center justify-items-center gap-3 px-6 text-center">{state === 'blocked' ? <CameraOff className="h-10 w-10" aria-hidden /> : <ScanFace className="h-12 w-12" aria-hidden />}<p>{state === 'blocked' ? 'The camera is not available. Allow camera access in the browser and try again.' : state === 'starting' ? 'Waiting for camera permission…' : 'The camera is off.'}</p></div>)}
            {state === 'on' && <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-[68%] w-[44%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] border-4 border-white/80" />}
          </div>
          <div className="mt-4 flex flex-wrap items-end gap-3">
            {team && <div className="min-w-56 flex-1"><Field label="Who is checking in"><select className="input-field" value={who} onChange={(e) => { setWho(e.target.value); setShot(''); }}>{people.map((p) => <option key={p.empId} value={p.empId}>{p.name}, {p.empId}</option>)}</select></Field></div>}
            {state === 'on'
              ? <button type="button" className="btn-primary min-h-11" onClick={capture}><Check className="h-4 w-4" aria-hidden />Capture and punch</button>
              : <button type="button" className="btn-primary min-h-11" disabled={state === 'starting'} onClick={start}><Camera className="h-4 w-4" aria-hidden />{shot ? 'Check in another' : 'Start camera'}</button>}
          </div>
          <p className="mt-3 text-sm text-ink-2">This screen takes the picture and records the time. It does not match faces yet: that needs the face recognition device or server. The picture is not saved.</p>
        </Card>
        <Card title="Today's check-ins" flush>
          <DataTable caption="Face check-ins today" rows={mine} rowKey={(p) => p.empId}
            empty={<EmptyState icon={ScanFace} title="No check-ins yet">Each punch appears here with its time.</EmptyState>}
            columns={[
              { key: 'name', label: 'Name', render: (p) => <span className="flex items-center gap-3"><Avatar name={p.name} size="sm" /><span><span className="block font-semibold">{p.name}</span><span className="text-xs text-ink-2">{p.department}</span></span></span> },
              { key: 'in', label: 'In', render: (p) => <span className="tabular-nums">{p.in}</span> },
              { key: 'out', label: 'Out', render: (p) => (p.out ? <span className="tabular-nums">{p.out}</span> : <Pill tone="ok" dot>On duty</Pill>) },
            ]} />
        </Card>
      </div>
    </div>
  );
}
