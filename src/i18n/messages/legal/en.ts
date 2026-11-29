import type es from "./es";

const en: typeof es = {
  shell: {
    effectiveSince: (date: string) => `Effective as of ${date}`,
    prevailNote:
      "This is a translation provided for convenience. The Spanish version of this document is the legally binding one and prevails in case of any discrepancy.",
  },
  updated: "November 28, 2026",
  privacy: {
    metaTitle: "Data processing policy",
    title: "Personal data processing policy",
    intro:
      "This policy explains how Citéame processes the personal data of the healthcare professionals who use the platform and of the patients who book appointments with them, in accordance with Law 1581 of 2012, Decree 1377 of 2013 and other Colombian data protection regulations.",
    s1Title: "1. Who is responsible for what",
    s1PatientsLabel: "Patient data:",
    s1PatientsBefore: " the controller is each practice or healthcare professional. Citéame acts as a ",
    s1PatientsRole: "processor",
    s1PatientsAfter: ": it stores and processes that data only to provide the service to the practice and according to its instructions.",
    s1ProsLabel: "Professionals' data",
    s1ProsText: " (account, email, payment details): the controller is Citéame.",
    s2Title: "2. What data we process",
    s2Items: [
      "From patients: name, mobile number (WhatsApp), email if provided, appointments (date, time, visit type, status), how they found the practice and the messages they send to the assistant on WhatsApp.",
      "From professionals: name, specialty, practice details, email, password (stored encrypted) and billing details.",
    ],
    s2NoteBefore: "Citéame ",
    s2NoteStrong: "does not store medical records",
    s2NoteAfter:
      " or diagnoses. We ask practices not to write clinical information in notes. Even so, the fact of having an appointment with a healthcare professional may be considered sensitive data, so we protect it as such.",
    s3Title: "3. What we use it for",
    s3Items: [
      "Booking, confirming, rescheduling and canceling appointments, and sending reminders via WhatsApp.",
      "Answering administrative questions through an AI assistant (hours, prices, address). The assistant does not give medical advice.",
      "Showing each practice its own statistics (appointments, no-shows, where its patients come from).",
      "Managing professionals' accounts, billing for the service and providing support.",
    ],
    s3Note: "We do not sell personal data or use it for third-party advertising.",
    s4Title: "4. Consent",
    s4Text:
      "Before booking, the patient authorizes the processing of their data (on the practice's page or by replying “ACEPTO” on WhatsApp). We store the date, the channel and the version of the accepted text. If the practice registers a patient in person, it declares that it obtained that consent; otherwise, the patient does not receive automated messages until they give consent.",
    s5Title: "5. Who we share it with",
    s5Intro: "We use providers that help us deliver the service, under contracts that require them to protect the data:",
    s5Items: [
      "Cloud hosting and database.",
      "Meta (WhatsApp Business) to send and receive messages.",
      "Anthropic, for the assistant's artificial intelligence model. It only receives what is needed to answer each conversation.",
      "The payment gateway, to bill professionals for the service.",
    ],
    s5Note: "Some of these providers are located outside Colombia; transfers are made with the safeguards required by law.",
    s6Title: "6. Your rights",
    s6Intro: "As the data subject, you can access, update, correct and request deletion of your data, revoke your consent and request proof of it.",
    s6PatientsLabel: "Patients:",
    s6PatientsText: " write to the practice where you booked. You can also write to us and we will forward your request.",
    s6OthersLabel: "Professionals and anyone else:",
    s6OthersText: " write to us at ",
    s6Deadlines:
      "We answer inquiries within 10 business days and complaints within 15 business days. If you are not satisfied, you can contact the Superintendence of Industry and Commerce (SIC).",
    s7Title: "7. Security and retention",
    s7Text:
      "We use encrypted connections, passwords stored with irreversible encryption, two-step verification for the Citéame team, lockout after repeated access attempts and daily backups. The Citéame team does not read conversations or patient names. We keep the data while the practice uses the service and for as long as the law requires; after that it is deleted or anonymized.",
    s8Title: "8. Changes",
    s8Text: "If we change this policy, we will notify you on the platform. The current version will always be on this page.",
  },
  terms: {
    metaTitle: "Terms and conditions",
    title: "Terms and conditions",
    intro: "By creating an account or using Citéame, you accept these terms. If you do not agree, do not use the platform.",
    s1Title: "1. What Citéame is",
    s1Before:
      "Citéame is software that helps healthcare professionals manage their schedule: a booking page, reminders, an AI assistant that handles administrative matters on WhatsApp and a dashboard with statistics. Citéame ",
    s1Strong: "does not provide healthcare services",
    s1After: " and does not replace the professional's judgment.",
    s2Title: "2. Accounts and access",
    s2Items: [
      "Any professional can create an account, but can only use the platform once their plan has been paid and activated by Citéame.",
      "If the plan expires, the page stops accepting bookings and the assistant is paused. The data is kept and the professional can download it.",
      "You are responsible for keeping your password secret and for the actions of the users you add to your practice.",
    ],
    s3Title: "3. Payments",
    s3Text: "Plans are paid monthly or for the chosen period, in advance. There are no lock-in contracts: if you do not renew, the service is paused when it expires.",
    s4Title: "4. The professional's responsibilities",
    s4Items: [
      "Obtain their patients' consent to process their data when registering them directly.",
      "Not use Citéame notes to store medical records or diagnoses.",
      "Review the conversations the assistant hands over, especially those marked as urgent or as medical questions.",
      "Keep their hours, prices and contact details up to date, because the assistant answers with that information.",
    ],
    s5Title: "5. The AI assistant",
    s5Text:
      "The assistant only handles administrative matters. When faced with medical questions or signs of an emergency, it replies with fixed messages that refer the patient to the professional or to the 123 emergency line. It may make mistakes on administrative matters; the professional can take over any conversation at any time.",
    s6Title: "6. Availability",
    s6Text:
      "We work to keep Citéame available at all times, but there may be interruptions due to maintenance or third-party failures (for example, WhatsApp). We make daily backups to protect the information.",
    s7Title: "7. Personal data",
    s7Before: "Data processing is governed by the ",
    s7Link: "Data processing policy",
    s7After: ".",
    s8Title: "8. Contact",
    s8Before: "Write to us at ",
    s8After: ". These terms are governed by the laws of Colombia.",
  },
};

export default en;
