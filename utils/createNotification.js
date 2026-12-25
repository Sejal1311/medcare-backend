import Notification from "../models/Notification.js";

const createNotification = async ({
  recipient,
  sender = null,
  type,
  title,
  message,
  relatedAppointment = null,
  relatedPrescription = null,
  relatedReport = null,
  relatedPayment = null,
}) => {
  return await Notification.create({
    recipient,
    sender,
    type,
    title,
    message,
    relatedAppointment,
    relatedPrescription,
    relatedReport,
    relatedPayment,
  });
};

export default createNotification;