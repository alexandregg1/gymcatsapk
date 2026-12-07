export const navigate = (name, params) => {
  const qs = params ? `?${new URLSearchParams(params)}` : '';
  location.hash = `/${name}${qs}`;
};
