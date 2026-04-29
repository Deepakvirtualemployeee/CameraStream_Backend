"use strict";

const CONSTANTS = {
  ROLES: {
    FLEET_MANAGER: 1,
    BROKER: 2,
    COMPANY_ADMINISTRATOR: 3,
    COMPANY_SAFETY_PERSONAL: 4,

    // Backward-compatible aliases for mixed datasets.
    SYSTEM_SUPER_ADMIN: "system-super-admin",
    SYSTEM_ADMINISTRATOR: "system-administrator",
    SYSTEM_TECHNICIAN: "system-technician",
    COMPANY_SUPPORT_USER: "company-support-user",
    COMPANY_PORTAL_USER: "company-portal-user",
    SYSTEM_SALES: "system-sales",
    COMPANY_ADMINISTRATOR_WITH_SUPPORT_USER: [
      3,
      "company-administrator",
      "company-support-user",
    ],
    COMPANY_ADMINISTRATOR_WITH_PORTAL_USER: [
      3,
      "company-administrator",
      "company-portal-user",
    ],
    COMPANY_ADMINISTRATOR_FOR_ALL_USER: [
      2,
      3,
      4,
      "company-administrator",
      "company-support-user",
      "company-portal-user",
      "company-broker",
      "company-safety-personal",
      "broker",
    ],
    SYSTEM_ADMINISTRATOR_AND_TECHNICIAN: [
      "system-administrator",
      "system-technician",
    ],
    SYSTEM_ADMINISTRATOR_AND_SUPER_ADMIN_AND_TECHNICIAN: [
      "system-super-admin",
      "system-administrator",
      "system-technician",
      "system-sales",
    ],
    SYSTEM_ADMINISTRATOR_AND_SUPER_ADMIN: [
      "system-super-admin",
      "system-administrator",
    ],
    SYSTEM_SALES_AND_SUPER_ADMIN: ["system-super-admin", "system-sales"],
    SUPER_ADMIN_SYSTEM_ADMIN_COMPANY_ADMIN: [
      "system-super-admin",
      "system-administrator",
      "company-administrator",
    ],
    CREATE_COMPANY_SYSTEM: [
      "system-super-admin",
      "system-technician",
      "company-portal-user",
    ],
    COMPANY_ACCESSIBLE_USERS: [
      "system-administrator",
      "system-technician",
      "system-super-admin",
    ],
    GROUP_ACCESSIBLE_USERS: ["system-administrator", "system-super-admin"],
    SYSTEM_TECH_AND_ADMIN: ["system-administrator", "system-technician"],
    ACCESS_SYSTEM_ADMIN: [
      "FMCSA",
      "create-system-technician",
      "disabled-access-to-companies",
    ],
    ACTIVE_SESSION_USERS: [
      "system-super-admin",
      "system-administrator",
      "system-technician",
      "company-administrator",
      "company-support-user",
      "company-portal-user",
      "company-fleet-manager",
      "system-sales",
    ],
  },
  PASSWORD_REGEX:
    /^(?=.*?[A-Z])(?=(.*[a-z]){1,})(?=(.*[\d]){1,})(?=(.*[\W]){1,})(?!.*\s).{8,14}$/,
  ELD_MODEL_HEADING: "PT30-T",
};

module.exports = CONSTANTS;
