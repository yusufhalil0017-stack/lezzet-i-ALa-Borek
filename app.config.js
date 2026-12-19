module.exports = ({ config }) => {
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID?.trim() || config.extra?.eas?.projectId;
  const owner = process.env.EXPO_PUBLIC_EAS_OWNER?.trim();

  if (projectId && !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(projectId)) {
    throw new Error('EXPO_PUBLIC_EAS_PROJECT_ID must be an EAS project UUID.');
  }

  return {
    ...config,
    ...(owner && { owner }),
    extra: {
      ...config.extra,
      ...(projectId && { eas: { projectId } }),
    },
    updates: projectId
      ? { enabled: true, url: `https://u.expo.dev/${projectId}` }
      : { enabled: false },
  };
};
