import ApolloClient from 'apollo-boost';
import { defaults, resolvers } from './LocalState';

export default new ApolloClient({
  // REACT_APP_API_URL: 빌드할 때 정하는 백엔드 주소 (도커는 docker-compose.yml에서 지정)
  uri:
    process.env.REACT_APP_API_URL ||
    (process.env.NODE_ENV === 'development'
      ? 'http://localhost:4000'
      : 'https://armystagram-backend.herokuapp.com'),
  clientState: {
    defaults,
    resolvers,
  },
  headers: {
    Authorization: `Bearer ${localStorage.getItem('token')}`,
  },
});
