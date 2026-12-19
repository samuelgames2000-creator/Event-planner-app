export type DemoProfile = {
  id: string;
  name: string;
  email: string;
  phone: string;
};

export const initialDemoProfiles: DemoProfile[] = [
  {
    id: "alex",
    name: "Alex Morgan",
    email: "alex.morgan@example.test",
    phone: "",
  },
  {
    id: "jamie",
    name: "Jamie Taylor",
    email: "jamie.taylor@example.test",
    phone: "",
  },
  {
    id: "riley",
    name: "Riley Parker",
    email: "riley.parker@example.test",
    phone: "",
  },
];
