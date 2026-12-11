import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { apiPath } from '../../apiPath';
import { MdPublish, MdPerson, MdLocalShipping } from 'react-icons/md';

interface PlanningResourceBoardProps {
  appointments: any[];
  selectedDate: string; // YYYY-MM-DD
  onRefresh: () => void;
}

const PlanningResourceBoard: React.FC<PlanningResourceBoardProps> = ({
  appointments,
  selectedDate,
  onRefresh,
}) => {
  const [employees, setEmployees] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [publishing, setPublishing] = useState(false);
  const [optimisticAssigned, setOptimisticAssigned] = useState<Record<string, string[]>>({});

  useEffect(() => {
    const token = localStorage.getItem('token');
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    Promise.all([
      axios.get(`${apiPath}/user/all`, { headers }).catch(() => ({ data: [] })),
      axios.get(`${apiPath}/api/vehicles`, { headers }).catch(() => ({ data: [] })),
    ]).then(([empRes, vehRes]) => {
      const empRaw = empRes.data?.users || empRes.data?.data || empRes.data || [];
      const vehRaw = vehRes.data?.vehicles || vehRes.data?.data || vehRes.data || [];
      setEmployees(Array.isArray(empRaw) ? empRaw : []);
      setVehicles(Array.isArray(vehRaw) ? vehRaw : []);
    });
  }, []);

  const dayAppointments = (appointments || []).filter((a) => {
    const d = a?.date || a?.startTime;
    if (!d) return false;
    return new Date(d).toISOString().slice(0, 10) === selectedDate;
  });

  const handlePublishDay = async () => {
    const drafts = dayAppointments.filter(
      (a) => String(a?.status || 'Draft').toLowerCase() === 'draft'
    );
    if (drafts.length === 0) {
      toast.info('No Draft appointments on this date to publish.');
      return;
    }
    setPublishing(true);
    try {
      const token = localStorage.getItem('token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      await Promise.all(
        drafts.map((a) =>
          axios.patch(
            `${apiPath}/api/appointment/${a._id}/status`,
            { status: 'Scheduled', publicationStatus: 'Published' },
            { headers }
          )
        )
      );
      toast.success(`Published ${drafts.length} appointment(s) for ${selectedDate}`);
      onRefresh();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to publish day');
    } finally {
      setPublishing(false);
    }
  };

  const handleDropOnEmployee = async (e: React.DragEvent, employeeId: string) => {
    e.preventDefault();
    const apptId = e.dataTransfer.getData('text/appointmentId');
    if (!apptId) return;
    const appt = appointments.find((a) => String(a._id) === apptId);
    if (!appt) return;
    const existing = Array.isArray(appt.assignedEmployees)
      ? appt.assignedEmployees.map((x: any) => (typeof x === 'string' ? x : x._id))
      : [];
    if (existing.includes(employeeId)) return;

    try {
      const token = localStorage.getItem('token');
      await axios.put(
        `${apiPath}/api/appointment/${apptId}`,
        { assignedEmployees: [employeeId] },
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );
      setOptimisticAssigned((prev) => ({
        ...prev,
        [apptId]: [employeeId],
      }));
      toast.success('Employee assigned');
      onRefresh();
    } catch (err: any) {
      const conflictMsg = err?.response?.data?.conflicts?.[0]?.message;
      toast.error(conflictMsg || err?.response?.data?.message || 'Assignment failed');
    }
  };

  const handleDropOnVehicle = async (e: React.DragEvent, vehicleId: string) => {
    e.preventDefault();
    const apptId = e.dataTransfer.getData('text/appointmentId');
    if (!apptId) return;
    try {
      const token = localStorage.getItem('token');
      await axios.put(
        `${apiPath}/api/appointment/${apptId}`,
        { vehicle: vehicleId },
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );
      toast.success('Vehicle assigned');
      onRefresh();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Vehicle assignment failed');
    }
  };

  const renderCard = (a: any) => (
    <div
      key={a._id}
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/appointmentId', String(a._id))}
      className="px-2.5 py-1.5 rounded-lg bg-primary/10 border border-primary/30 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-grab active:cursor-grabbing"
    >
      <div>{a.appointmentType || 'Appointment'}</div>
      <div className="text-[10px] text-slate-500">
        {a.status || 'Draft'} • {a.workLocation || a.departureLocation || ''}
      </div>
    </div>
  );

  return (
    <div className="bg-white dark:bg-boxdark rounded-2xl border border-slate-200 dark:border-strokedark p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-800 dark:text-white">
            Resource Board ({selectedDate})
          </h3>
          <p className="text-xs text-slate-500">
            Drag any appointment card onto an Employee or Vehicle lane to assign.
          </p>
        </div>
        <button
          type="button"
          onClick={handlePublishDay}
          disabled={publishing}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
        >
          <MdPublish className="w-4 h-4" />
          <span>{publishing ? 'Publishing...' : 'Publish Whole Day'}</span>
        </button>
      </div>

      {/* Unassigned / Day Pool */}
      <div className="p-3 rounded-xl bg-slate-50 dark:bg-meta-4/40 border border-slate-200 dark:border-strokedark">
        <div className="text-[11px] font-bold uppercase text-slate-500 mb-2">
          Day Appointments ({dayAppointments.length})
        </div>
        <div className="flex flex-wrap gap-2">
          {dayAppointments.length === 0 ? (
            <span className="text-xs text-slate-400">No appointments on {selectedDate}</span>
          ) : (
            dayAppointments.map(renderCard)
          )}
        </div>
      </div>

      {/* Employee Lanes */}
      <div className="space-y-2">
        <div className="text-xs font-bold uppercase text-slate-500 flex items-center gap-1.5">
          <MdPerson className="w-4 h-4" /> Employees
        </div>
        {employees.slice(0, 15).map((emp) => {
          const empName =
            emp.name || emp.username || `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || 'Staff';
          const laneAppts = dayAppointments.filter((a) => {
            const ids = [
              ...(a.assignedEmployees || []).map((x: any) => String(typeof x === 'string' ? x : x._id)),
              ...(optimisticAssigned[String(a._id)] || []),
            ];
            return ids.includes(String(emp._id));
          });
          return (
            <div
              key={emp._id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handleDropOnEmployee(e, emp._id)}
              className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-strokedark min-h-[48px]"
            >
              <div className="w-40 shrink-0 text-xs font-bold text-slate-700 dark:text-slate-200 truncate">
                {empName}
              </div>
              <div className="flex flex-wrap gap-2 flex-1">
                {laneAppts.length === 0 ? (
                  <span className="text-[11px] text-slate-400">Drop appointment here</span>
                ) : (
                  laneAppts.map(renderCard)
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Vehicle Lanes */}
      <div className="space-y-2">
        <div className="text-xs font-bold uppercase text-slate-500 flex items-center gap-1.5">
          <MdLocalShipping className="w-4 h-4" /> Vehicles
        </div>
        {vehicles.slice(0, 15).map((veh) => {
          const laneAppts = dayAppointments.filter(
            (a) => String(typeof a.vehicle === 'string' ? a.vehicle : a.vehicle?._id) === String(veh._id)
          );
          return (
            <div
              key={veh._id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handleDropOnVehicle(e, veh._id)}
              className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-strokedark min-h-[48px]"
            >
              <div className="w-40 shrink-0 text-xs font-bold text-slate-700 dark:text-slate-200 truncate">
                {veh.name || veh.licensePlate || 'Vehicle'}
              </div>
              <div className="flex flex-wrap gap-2 flex-1">
                {laneAppts.length === 0 ? (
                  <span className="text-[11px] text-slate-400">Drop appointment here</span>
                ) : (
                  laneAppts.map(renderCard)
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default PlanningResourceBoard;
