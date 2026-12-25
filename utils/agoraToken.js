import agoraAccess from "agora-access-token";

const { RtcTokenBuilder, RtcRole } = agoraAccess;

export const generateAgoraRtcToken = ({
  channelName,
  uid = 0,
  role = RtcRole.PUBLISHER,
}) => {
  const appId =
    process.env.AGORA_APP_ID || "40ec841159ac460292d82d31beb66c8d";
  const appCertificate =
    process.env.AGORA_APP_CERTIFICATE || "0fec30b568e541e0a9b5916b04679584";

  // If no certificate is configured, return null token (supports Agora App ID / testing mode)
  if (!appCertificate || !appCertificate.trim()) {
    return {
      appId,
      channelName,
      token: null,
      uid,
    };
  }

  // Token expires in 2 hours
  const expirationTimeInSeconds = 3600 * 2;
  const currentTimestamp = Math.floor(Date.now() / 1000);
  const privilegeExpiredTs = currentTimestamp + expirationTimeInSeconds;

  const token = RtcTokenBuilder.buildTokenWithUid(
    appId,
    appCertificate.trim(),
    channelName,
    uid,
    role,
    privilegeExpiredTs
  );

  return {
    appId,
    channelName,
    token,
    uid,
  };
};
