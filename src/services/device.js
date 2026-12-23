const sazumi_desktopPlatforms = /^(Windows|macOS|Linux|Chrome OS|Chromium OS)$/i;

export function sazumi_classifyDevice(sazumi_headers) {
  const sazumi_agent = sazumi_headers['user-agent'] || '';
  const sazumi_platform = (sazumi_headers['sec-ch-ua-platform'] || '').replaceAll('"', '');
  const sazumi_isApple = /iPhone|iPod|iPad/i.test(sazumi_agent);
  const sazumi_isTablet = /iPad|Android(?!.*Mobile)|Tablet|Silk|Kindle/i.test(sazumi_agent);
  const sazumi_isPhone = /iPhone|iPod|Android.*Mobile|Windows Phone|Opera Mini|Mobile/i.test(sazumi_agent);
  const sazumi_claimsMobile = (sazumi_isTablet || sazumi_isPhone) && !/Windows NT/i.test(sazumi_agent);
  const sazumi_contradicts = sazumi_desktopPlatforms.test(sazumi_platform) || (sazumi_isApple && sazumi_headers['sec-ch-ua']);
  return sazumi_claimsMobile && !sazumi_contradicts ? 'mobile' : 'desktop';
}
