import React, { useEffect } from 'react';
import { withRouter } from 'react-router-dom';
import { useQuery } from 'react-apollo-hooks';
import { SEARCH } from './SearchQueries';
import SearchPresenter from './SearchPresenter';
import { toast } from 'react-toastify';

export default withRouter(({ location: { search } }) => {
  const term = (new URLSearchParams(search).get('term') || '').trim();

  const { data, loading } = useQuery(SEARCH, {
    skip: term === '',
    variables: {
      term,
    },
  });

  const empty = !loading && data && data.searchPost && data.searchPost.length === 0;
  useEffect(() => {
    if (empty) toast.error('일치하는 검색결과가 없어요 ㅠ');
  }, [empty, term]);

  let images = [];
  if (data && data.searchPost) {
    data.searchPost.forEach(post => {
      post.files.forEach(file => {
        images.push(file.url);  
      });
    });
  }
  
  return <SearchPresenter loading={loading} images={images} />;
});
