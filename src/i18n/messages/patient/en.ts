import type es from "./es";

const en: typeof es = {
  madeWith: "Scheduling by",
  weekdaysShort: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],

  doctor: {
    notFoundTitle: "Page not found",
    metaDescription: (doctorName: string) => `Book your appointment with ${doctorName} online.`,
    whereTitle: "Location",
    viewMap: "View on map ↗",
    hoursTitle: "Hours",
    closed: "Closed",
    faqTitle: "Frequently asked questions",
    bookTitle: "Book your appointment",
    bookSubtitle: "No account needed. Takes less than a minute.",
    notBookable: "This practice isn't taking online bookings right now.",
    writeWhatsapp: (phone: string) => ` Message them on WhatsApp at ${phone}.`,
  },

  og: {
    alt: "Book your appointment online",
    defaultSpecialty: "Online medical scheduling",
    cta: "Book your appointment here",
    sub: "in under a minute, no phone call",
  },

  showcase: {
    procedures: "Procedures",
    priceFrom: (price: string) => `from ${price}`,
    bookAssessment: "Book a consultation →",
    photos: "Photos",
    photoAlt: "Photo of the practice",
    videos: "Videos",
    videoTitle: "Video",
  },

  booking: {
    doneTitle: "All set! Your appointment is booked",
    with: "with",
    at: "at",
    doneWhatsapp: "We'll message you on WhatsApp to confirm and remind you of your appointment.",
    manageLink: "View, reschedule or cancel my appointment",
    saveLink: "Save this link: you can use it to reschedule or cancel without calling.",
    addToCalendar: "Add to my calendar",
    waMessage: (clinicName: string, date: string, time: string) =>
      `Hi, I just booked an appointment at ${clinicName} for ${date} at ${time}.`,
    writeClinic: "Message the practice",
    step1: "1 · Visit type",
    step2: "2 · Day",
    step3: "3 · Time",
    step4: "4 · Your details",
    pickDayFirst: "Pick a day to see available times.",
    noSlots: "No times left that day. Try another one.",
    nameLabel: "Full name",
    phoneLabel: "Mobile (WhatsApp)",
    referralLabel: "How did you hear about us?",
    consentBefore: (clinicName: string) =>
      `I authorize ${clinicName} to use my contact details to manage my appointment and send me WhatsApp reminders, in accordance with the`,
    consentLink: "data processing policy",
    consentAfter: "(Colombian Law 1581 of 2012).",
    submitting: "Booking…",
    submitAt: (time: string) => `Book · ${time}`,
    pickDayTime: "Pick a day and time",
  },

  appointment: {
    metaTitle: "Your appointment",
    hello: (firstName: string) => `Hi, ${firstName}`,
    title: (doctorName: string) => `Your appointment with ${doctorName}`,
    defaultService: "Visit",
    tooLate: (hours: number) =>
      `Your appointment is less than ${hours} hours away, so any changes must be made directly with the practice.`,
    writeWhatsapp: "Message on WhatsApp",
    cancelled: "This appointment has been canceled.",
    bookNew: "Book a new one",
    questions: (phone: string) => `Questions? The practice's WhatsApp: ${phone}`,
    calendarTitle: (doctor: string) => `Appointment with ${doctor}`,
    calendarDetails: (service: string, url: string) => `${service}. To change or cancel: ${url}`,
    addToCalendar: "Add to my calendar",
    addGoogle: "Google Calendar",
    addOther: "iPhone, Outlook or other",
  },

  manage: {
    couldNotComplete: "Something went wrong",
    confirmAttendance: "Confirm my attendance",
    changeDate: "Reschedule",
    cancelAppointment: "Cancel appointment",
    cancelQuestion: "Are you sure you want to cancel your appointment?",
    cancelHint: "The slot will be freed up for another patient.",
    cancelling: "Canceling…",
    yesCancel: "Yes, cancel",
    noBack: "No, go back",
    newDay: "New day",
    newTime: "New time",
    searching: "Looking for times…",
    noSlots: "No times left that day.",
    saveChange: "Save change",
  },

  errors: {
    name: "Enter your full name",
    phone: "Enter your 10-digit mobile number",
    consent: "You must accept the data processing policy to book",
    checkData: "Please check your details",
    genericFail: "We couldn't book your appointment. Please try again in a few minutes.",
    notAccepting: "This practice isn't taking online bookings.",
    tooMany: "You've made too many bookings in a row. Wait a while or message the practice.",
    maxUpcoming: (n: number) =>
      `You already have ${n} upcoming appointments with this practice. For another one, message them directly or cancel one from your link.`,
    slotTaken: "Someone just took that time. Please pick another one.",
    notFound: "We couldn't find this appointment.",
    cantChange: "This appointment can no longer be rescheduled online. Please message the practice.",
    cantCancel: "This appointment can no longer be canceled online. Please message the practice.",
    pickDayTime: "Pick a day and time.",
    slotUnavailable: "That time is no longer available. Please pick another one.",
    nothingToConfirm: "There's nothing to confirm.",
  },
};

export default en;
