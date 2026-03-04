import { ScenarioInput } from "../src/domain/models";

export const scenarios: Array<{ name: string; description: string; input: ScenarioInput }> = [
  {
    name: "Delay Cascade",
    description: "Upstream job overruns and pushes dependent jobs on the same line.",
    input: {
      workCenters: [
        {
          id: "wc-line-1",
          name: "Extrusion Line 1",
          shifts: [
            { dayOfWeek: 1, startHour: 8, endHour: 17 },
            { dayOfWeek: 2, startHour: 8, endHour: 17 },
            { dayOfWeek: 3, startHour: 8, endHour: 17 },
            { dayOfWeek: 4, startHour: 8, endHour: 17 },
            { dayOfWeek: 5, startHour: 8, endHour: 17 },
          ],
          maintenanceWindows: [],
        },
      ],
      workOrders: [
        {
          id: "wo-100",
          workOrderNumber: "WO-100",
          manufacturingOrderId: "mo-1",
          workCenterId: "wc-line-1",
          startDate: "2026-03-09T08:00:00Z",
          endDate: "2026-03-09T10:00:00Z",
          durationMinutes: 180, // overruns planned 120m
          isMaintenance: false,
          dependsOnWorkOrderIds: [],
        },
        {
          id: "wo-101",
          workOrderNumber: "WO-101",
          manufacturingOrderId: "mo-1",
          workCenterId: "wc-line-1",
          startDate: "2026-03-09T10:00:00Z",
          endDate: "2026-03-09T12:00:00Z",
          durationMinutes: 120,
          isMaintenance: false,
          dependsOnWorkOrderIds: ["wo-100"],
        },
        {
          id: "wo-102",
          workOrderNumber: "WO-102",
          manufacturingOrderId: "mo-1",
          workCenterId: "wc-line-1",
          startDate: "2026-03-09T12:00:00Z",
          endDate: "2026-03-09T14:00:00Z",
          durationMinutes: 90,
          isMaintenance: false,
          dependsOnWorkOrderIds: ["wo-101"],
        },
      ],
      manufacturingOrders: [
        {
          id: "mo-1",
          manufacturingOrderNumber: "MO-1",
          itemId: "pipe-25mm",
          quantity: 500,
          dueDate: "2026-03-15T00:00:00Z",
        },
      ],
    },
  },
  {
    name: "Maintenance Interruption",
    description: "Job spans a maintenance window; work must pause and resume after maintenance within shifts.",
    input: {
      workCenters: [
        {
          id: "wc-line-2",
          name: "Extrusion Line 2",
          shifts: [
            { dayOfWeek: 1, startHour: 6, endHour: 14 },
            { dayOfWeek: 2, startHour: 6, endHour: 14 },
            { dayOfWeek: 3, startHour: 6, endHour: 14 },
            { dayOfWeek: 4, startHour: 6, endHour: 14 },
            { dayOfWeek: 5, startHour: 6, endHour: 14 },
          ],
          maintenanceWindows: [
            {
              startDate: "2026-03-10T10:00:00Z",
              endDate: "2026-03-10T12:00:00Z",
              reason: "Quarterly PM",
            },
          ],
        },
      ],
      workOrders: [
        {
          id: "wo-200",
          workOrderNumber: "WO-200",
          manufacturingOrderId: "mo-2",
          workCenterId: "wc-line-2",
          startDate: "2026-03-10T09:00:00Z",
          endDate: "2026-03-10T13:00:00Z",
          durationMinutes: 240,
          isMaintenance: false,
          dependsOnWorkOrderIds: [],
        },
        {
          id: "wo-201",
          workOrderNumber: "WO-201",
          manufacturingOrderId: "mo-2",
          workCenterId: "wc-line-2",
          startDate: "2026-03-10T13:00:00Z",
          endDate: "2026-03-10T15:00:00Z",
          durationMinutes: 90,
          isMaintenance: false,
          dependsOnWorkOrderIds: ["wo-200"],
        },
      ],
      manufacturingOrders: [
        {
          id: "mo-2",
          manufacturingOrderNumber: "MO-2",
          itemId: "pipe-50mm",
          quantity: 200,
          dueDate: "2026-03-18T00:00:00Z",
        },
      ],
    },
  },
  {
    name: "Center Conflict",
    description: "Two independent orders on the same center overlap in the plan; scheduler queues them.",
    input: {
      workCenters: [
        {
          id: "wc-line-3",
          name: "Coating Line",
          shifts: [
            { dayOfWeek: 1, startHour: 7, endHour: 15 },
            { dayOfWeek: 2, startHour: 7, endHour: 15 },
            { dayOfWeek: 3, startHour: 7, endHour: 15 },
            { dayOfWeek: 4, startHour: 7, endHour: 15 },
            { dayOfWeek: 5, startHour: 7, endHour: 15 },
          ],
          maintenanceWindows: [],
        },
      ],
      workOrders: [
        {
          id: "wo-300",
          workOrderNumber: "WO-300",
          manufacturingOrderId: "mo-3",
          workCenterId: "wc-line-3",
          startDate: "2026-03-11T07:00:00Z",
          endDate: "2026-03-11T10:00:00Z",
          durationMinutes: 180,
          isMaintenance: false,
          dependsOnWorkOrderIds: [],
        },
        {
          id: "wo-301",
          workOrderNumber: "WO-301",
          manufacturingOrderId: "mo-3",
          workCenterId: "wc-line-3",
          startDate: "2026-03-11T08:30:00Z",
          endDate: "2026-03-11T11:00:00Z",
          durationMinutes: 120,
          isMaintenance: false,
          dependsOnWorkOrderIds: [],
        },
      ],
      manufacturingOrders: [
        {
          id: "mo-3",
          manufacturingOrderNumber: "MO-3",
          itemId: "coated-pipe",
          quantity: 120,
          dueDate: "2026-03-20T00:00:00Z",
        },
      ],
    },
  },
  {
    name: "Night Shift Crossover",
    description: "Work spans a cross-midnight shift; scheduler should roll seamlessly across days.",
    input: {
      workCenters: [
        {
          id: "wc-night-1",
          name: "Night Line",
          shifts: [
            { dayOfWeek: 1, startHour: 22, endHour: 6 },
            { dayOfWeek: 2, startHour: 22, endHour: 6 },
            { dayOfWeek: 3, startHour: 22, endHour: 6 },
            { dayOfWeek: 4, startHour: 22, endHour: 6 },
          ],
          maintenanceWindows: [],
        },
      ],
      workOrders: [
        {
          id: "wo-400",
          workOrderNumber: "WO-400",
          manufacturingOrderId: "mo-4",
          workCenterId: "wc-night-1",
          startDate: "2026-03-16T21:00:00Z",
          endDate: "2026-03-17T03:00:00Z",
          durationMinutes: 300,
          isMaintenance: false,
          dependsOnWorkOrderIds: [],
        },
        {
          id: "wo-401",
          workOrderNumber: "WO-401",
          manufacturingOrderId: "mo-4",
          workCenterId: "wc-night-1",
          startDate: "2026-03-17T03:00:00Z",
          endDate: "2026-03-17T06:00:00Z",
          durationMinutes: 180,
          isMaintenance: false,
          dependsOnWorkOrderIds: ["wo-400"],
        },
      ],
      manufacturingOrders: [
        {
          id: "mo-4",
          manufacturingOrderNumber: "MO-4",
          itemId: "night-batch",
          quantity: 80,
          dueDate: "2026-03-25T00:00:00Z",
        },
      ],
    },
  },
  {
    name: "Weekend Skip",
    description: "Plant runs Tue–Sat with a Saturday maintenance; scheduler should skip Sunday/Monday.",
    input: {
      workCenters: [
        {
          id: "wc-weekend",
          name: "Weekend Line",
          shifts: [
            { dayOfWeek: 2, startHour: 7, endHour: 17 },
            { dayOfWeek: 3, startHour: 7, endHour: 17 },
            { dayOfWeek: 4, startHour: 7, endHour: 17 },
            { dayOfWeek: 5, startHour: 7, endHour: 17 },
            { dayOfWeek: 6, startHour: 7, endHour: 17 },
          ],
          maintenanceWindows: [
            { startDate: "2026-03-21T11:00:00Z", endDate: "2026-03-21T13:00:00Z", reason: "Saturday PM" },
          ],
        },
      ],
      workOrders: [
        {
          id: "wo-500",
          workOrderNumber: "WO-500",
          manufacturingOrderId: "mo-5",
          workCenterId: "wc-weekend",
          startDate: "2026-03-20T15:00:00Z",
          endDate: "2026-03-20T19:00:00Z",
          durationMinutes: 240,
          isMaintenance: false,
          dependsOnWorkOrderIds: [],
        },
        {
          id: "wo-501",
          workOrderNumber: "WO-501",
          manufacturingOrderId: "mo-5",
          workCenterId: "wc-weekend",
          startDate: "2026-03-21T09:00:00Z",
          endDate: "2026-03-21T12:00:00Z",
          durationMinutes: 180,
          isMaintenance: false,
          dependsOnWorkOrderIds: ["wo-500"],
        },
        {
          id: "wo-502",
          workOrderNumber: "WO-502",
          manufacturingOrderId: "mo-5",
          workCenterId: "wc-weekend",
          startDate: "2026-03-22T09:00:00Z",
          endDate: "2026-03-22T11:00:00Z",
          durationMinutes: 120,
          isMaintenance: false,
          dependsOnWorkOrderIds: ["wo-501"],
        },
      ],
      manufacturingOrders: [
        {
          id: "mo-5",
          manufacturingOrderNumber: "MO-5",
          itemId: "weekend-run",
          quantity: 150,
          dueDate: "2026-03-28T00:00:00Z",
        },
      ],
    },
  },
];
