import { ReflowInput } from "../src/reflow/types";

export const scenarios: Array<{ name: string; description: string; input: ReflowInput }> = [
  {
    name: "Delay Cascade",
    description: "Upstream job overruns and pushes dependent jobs on the same line.",
    input: {
      workCenters: [
        {
          docId: "wc-line-1",
          docType: "workCenter",
          data: {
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
        },
      ],
      workOrders: [
        {
          docId: "wo-100",
          docType: "workOrder",
          data: {
            workOrderNumber: "WO-100",
            manufacturingOrderId: "mo-1",
            workCenterId: "wc-line-1",
            startDate: "2026-03-09T08:00:00Z",
            endDate: "2026-03-09T10:00:00Z",
            durationMinutes: 180, // overruns planned 120m
            isMaintenance: false,
            dependsOnWorkOrderIds: [],
          },
        },
        {
          docId: "wo-101",
          docType: "workOrder",
          data: {
            workOrderNumber: "WO-101",
            manufacturingOrderId: "mo-1",
            workCenterId: "wc-line-1",
            startDate: "2026-03-09T10:00:00Z",
            endDate: "2026-03-09T12:00:00Z",
            durationMinutes: 120,
            isMaintenance: false,
            dependsOnWorkOrderIds: ["wo-100"],
          },
        },
        {
          docId: "wo-102",
          docType: "workOrder",
          data: {
            workOrderNumber: "WO-102",
            manufacturingOrderId: "mo-1",
            workCenterId: "wc-line-1",
            startDate: "2026-03-09T12:00:00Z",
            endDate: "2026-03-09T14:00:00Z",
            durationMinutes: 90,
            isMaintenance: false,
            dependsOnWorkOrderIds: ["wo-101"],
          },
        },
      ],
      manufacturingOrders: [
        {
          docId: "mo-1",
          docType: "manufacturingOrder",
          data: {
            manufacturingOrderNumber: "MO-1",
            itemId: "pipe-25mm",
            quantity: 500,
            dueDate: "2026-03-15T00:00:00Z",
          },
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
          docId: "wc-line-2",
          docType: "workCenter",
          data: {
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
        },
      ],
      workOrders: [
        {
          docId: "wo-200",
          docType: "workOrder",
          data: {
            workOrderNumber: "WO-200",
            manufacturingOrderId: "mo-2",
            workCenterId: "wc-line-2",
            startDate: "2026-03-10T09:00:00Z",
            endDate: "2026-03-10T13:00:00Z",
            durationMinutes: 240,
            isMaintenance: false,
            dependsOnWorkOrderIds: [],
          },
        },
        {
          docId: "wo-201",
          docType: "workOrder",
          data: {
            workOrderNumber: "WO-201",
            manufacturingOrderId: "mo-2",
            workCenterId: "wc-line-2",
            startDate: "2026-03-10T13:00:00Z",
            endDate: "2026-03-10T15:00:00Z",
            durationMinutes: 90,
            isMaintenance: false,
            dependsOnWorkOrderIds: ["wo-200"],
          },
        },
      ],
      manufacturingOrders: [
        {
          docId: "mo-2",
          docType: "manufacturingOrder",
          data: {
            manufacturingOrderNumber: "MO-2",
            itemId: "pipe-50mm",
            quantity: 200,
            dueDate: "2026-03-18T00:00:00Z",
          },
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
          docId: "wc-line-3",
          docType: "workCenter",
          data: {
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
        },
      ],
      workOrders: [
        {
          docId: "wo-300",
          docType: "workOrder",
          data: {
            workOrderNumber: "WO-300",
            manufacturingOrderId: "mo-3",
            workCenterId: "wc-line-3",
            startDate: "2026-03-11T07:00:00Z",
            endDate: "2026-03-11T10:00:00Z",
            durationMinutes: 180,
            isMaintenance: false,
            dependsOnWorkOrderIds: [],
          },
        },
        {
          docId: "wo-301",
          docType: "workOrder",
          data: {
            workOrderNumber: "WO-301",
            manufacturingOrderId: "mo-3",
            workCenterId: "wc-line-3",
            startDate: "2026-03-11T08:30:00Z",
            endDate: "2026-03-11T11:00:00Z",
            durationMinutes: 120,
            isMaintenance: false,
            dependsOnWorkOrderIds: [],
          },
        },
      ],
      manufacturingOrders: [
        {
          docId: "mo-3",
          docType: "manufacturingOrder",
          data: {
            manufacturingOrderNumber: "MO-3",
            itemId: "coated-pipe",
            quantity: 120,
            dueDate: "2026-03-20T00:00:00Z",
          },
        },
      ],
    },
  },
];
