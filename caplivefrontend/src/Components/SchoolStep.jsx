import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PROGRAMS, cleanSchoolName, getRememberedSchool, needsSchoolStep, normalizeProgram } from '../lib/schools.js';
import { createSchoolPicker } from '../lib/schoolPicker.js';

// Asks for school and education type when a student arrives without them (e.g. from an ad).
// The configurator is only mounted afterwards, so it starts with the right cap.
export default function SchoolStep({ children }) {
  const [searchParams, setSearchParams] = useSearchParams();
  if (!needsSchoolStep(searchParams.toString())) return children;

  const finish = (school, program) => {
    const next = new URLSearchParams(searchParams);
    next.set('program', program);
    next.set('school', school);
    const { pathname } = window.location;
    setSearchParams(next, { replace: true });
    // The router drops the trailing slash of /studentlife/, which the live server answers with 404 on refresh.
    window.history.replaceState(window.history.state, '', `${pathname}?${next}`);
  };
  return (
    <SchoolForm
      initialSchool={cleanSchoolName(searchParams.get('school')) || getRememberedSchool()}
      initialProgram={normalizeProgram(searchParams.get('program')) || ''}
      onDone={finish}
    />
  );
}

function SchoolForm({ initialSchool, initialProgram, onDone }) {
  const mountRef = useRef(null);
  const pickerRef = useRef(null);
  const [initial] = useState(initialSchool);
  const [school, setSchool] = useState(initialSchool);
  const [program, setProgram] = useState(initialProgram);
  const [programError, setProgramError] = useState(false);

  useEffect(() => {
    pickerRef.current = createSchoolPicker(mountRef.current, { value: initial, onChange: setSchool });
    return () => pickerRef.current.destroy();
  }, [initial]);

  const submit = (e) => {
    e.preventDefault();
    if (!pickerRef.current.validate()) return;
    if (!program) { setProgramError(true); return; }
    onDone(pickerRef.current.getSchool(), program);
  };

  return (
    <main className="min-h-screen bg-gray-100 text-gray-900 flex items-start justify-center px-4 pt-16 pb-48">
      <form onSubmit={submit} noValidate className="w-full max-w-md bg-white rounded-xl shadow-lg p-6 sm:p-8">
        <h1 className="text-xl font-bold mb-1">Vælg din skole og uddannelse</h1>
        <p className="text-sm text-gray-600 mb-6">Så viser vi den rigtige hue til dig.</p>
        <div ref={mountRef} />
        <label htmlFor="school-step-program" className="block font-semibold mb-1.5">Vælg din uddannelse *</label>
        <select
          id="school-step-program"
          value={program}
          disabled={!school}
          onChange={(e) => { setProgram(e.target.value); setProgramError(false); }}
          aria-describedby="school-step-program-error"
          className="w-full p-3 border border-gray-400 rounded-md text-base bg-white disabled:bg-gray-100 disabled:text-gray-500"
        >
          <option value="">{school ? 'Vælg uddannelse' : 'Vælg først din skole'}</option>
          {PROGRAMS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
        </select>
        <p id="school-step-program-error" role="alert" className="text-sm text-red-700 mt-1.5">{programError ? 'Vælg venligst din uddannelse' : ''}</p>
        <button type="submit" className="w-full mt-5 py-3 rounded-md bg-[#053638] text-white font-semibold">Fortsæt</button>
      </form>
    </main>
  );
}
