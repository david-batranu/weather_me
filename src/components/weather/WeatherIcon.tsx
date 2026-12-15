import { getWeatherInfo } from '../../services/providers/wmo';

interface WeatherIconProps {
  code: number;
  isDay?: boolean;
  className?: string;
}

const INK = '#2B2D31';

export function WeatherIcon({ code, isDay = true, className = 'h-6 w-6' }: WeatherIconProps) {
  const { category } = getWeatherInfo(code);

  switch (category) {
    case 'clear':
      return isDay ? (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const x1 = 20 + Math.cos(rad) * 11.5;
            const y1 = 20 + Math.sin(rad) * 11.5;
            const x2 = 20 + Math.cos(rad) * 15.5;
            const y2 = 20 + Math.sin(rad) * 15.5;
            return (
              <line
                key={deg}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={INK}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            );
          })}
          <circle cx="20" cy="20" r="8.5" fill="#F5C242" stroke={INK} strokeWidth="2" />
        </svg>
      ) : (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <path
            d="M24.5 9.5a10.5 10.5 0 1 0 6 19.1A9 9 0 0 1 24.5 9.5Z"
            fill="#F5C242"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="29" cy="12" r="1.4" fill={INK} />
        </svg>
      );

    case 'partly-cloudy':
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <circle cx="26" cy="14" r="6.5" fill="#F5C242" stroke={INK} strokeWidth="1.9" />
          <path
            d="M11 30h16.5a5.5 5.5 0 0 0 1-10.9A7 7 0 0 0 15.2 17a5.5 5.5 0 0 0-4.2 13Z"
            fill="#D8E4EC"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'cloudy':
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <path
            d="M10.5 29h19a5.5 5.5 0 0 0 1-10.9A7.2 7.2 0 0 0 16.6 15a5.5 5.5 0 0 0-6.1 14Z"
            fill="#99B7C7"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'fog':
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <path
            d="M10.5 23.5h19a4.8 4.8 0 0 0 .8-9.5A6.5 6.5 0 0 0 17.5 12a4.8 4.8 0 0 0-7 11.5Z"
            fill="#D8E4EC"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <line x1="9" y1="28" x2="31" y2="28" stroke={INK} strokeWidth="2" strokeLinecap="round" />
          <line x1="12" y1="32.5" x2="28" y2="32.5" stroke={INK} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'drizzle':
    case 'rain':
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <path
            d="M10.5 24h19a5 5 0 0 0 1-9.9A6.8 6.8 0 0 0 17 11.5a5 5 0 0 0-6.5 12.5Z"
            fill="#99B7C7"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {[14, 20.5, 27].map((x) => (
            <path
              key={x}
              d={`M${x} 27.5l-1.7 3.8a1.8 1.8 0 1 0 3.4 0l-1.7-3.8Z`}
              fill="var(--accent-primary)"
              stroke={INK}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
          ))}
        </svg>
      );

    case 'snow':
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <path
            d="M10.5 23.5h19a5 5 0 0 0 1-9.9A6.8 6.8 0 0 0 17 11a5 5 0 0 0-6.5 12.5Z"
            fill="#D8E4EC"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {[14, 20, 26].map((x) => (
            <g key={x} stroke={INK} strokeWidth="1.6" strokeLinecap="round">
              <line x1={x} y1="27.5" x2={x} y2="33.5" />
              <line x1={x - 2.6} y1="29" x2={x + 2.6} y2="32" />
              <line x1={x + 2.6} y1="29" x2={x - 2.6} y2="32" />
            </g>
          ))}
        </svg>
      );

    case 'thunderstorm':
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <path
            d="M10.5 23h19a5 5 0 0 0 1-9.9A6.8 6.8 0 0 0 17 10.5a5 5 0 0 0-6.5 12.5Z"
            fill="#6A7B88"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M21.5 22l-4 7h4l-2 6 6.5-8h-4l2-5h-2.5Z"
            fill="#F5C242"
            stroke={INK}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}
